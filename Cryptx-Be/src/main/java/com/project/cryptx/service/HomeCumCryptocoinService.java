package com.project.cryptx.service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;

import org.springframework.cache.annotation.Cacheable;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;

import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.beans.factory.annotation.Value;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.project.cryptx.dto.BinanceTickerDto;
import com.project.cryptx.dto.CryptoDto;
import com.project.cryptx.exception.ExternalServiceException;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import io.github.resilience4j.retry.annotation.Retry;
import lombok.extern.slf4j.Slf4j;
import reactor.core.publisher.Mono;

@Slf4j
@Service
public class HomeCumCryptocoinService {

    @Value("${crypto.logo-dev.image-token}")
    private String imageToken;

    @Value("${crypto-base-url.binance}")
    private String binanceBaseUrl;

    @Value("${crypto-base-url.exchange-rate}")
    private String exchangeRateBaseUrl;

    @Value("${crypto-base-url.image}")
    private String imageBaseUrl;

    private final WebClient webClient;

    public HomeCumCryptocoinService(WebClient webClient) {
        this.webClient = webClient;
    }

    private final AtomicReference<List<BinanceTickerDto>> topCoinsCache = new AtomicReference<>(
            Collections.emptyList());

    private final AtomicReference<List<CryptoDto>> allCryptoCache = new AtomicReference<>(
            Collections.emptyList());

    private static final ObjectMapper mapper = new ObjectMapper().findAndRegisterModules();
    private static final Path BACKUP_FILE = Path.of("backup", "market-cache-backup.json");
    private static final int MAX_REFRESH_RETRIES = 3;
    private static final long RETRY_DELAY_MINUTES = 5;
    private static final int BACKUP_BATCH_SIZE = 100;

    private final AtomicReference<Double> usdToInrRateCache = new AtomicReference<>(92.5);
    private final AtomicLong lastMarketFetchAttemptMs = new AtomicLong(0);
    private final AtomicBoolean lastFetchSucceeded = new AtomicBoolean(false);

    private final ScheduledExecutorService retryScheduler = Executors.newSingleThreadScheduledExecutor(r -> {
        Thread t = new Thread(r, "market-retry-scheduler");
        t.setDaemon(true);
        return t;
    });
    private final ExecutorService backupExecutor = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "market-backup-writer");
        t.setDaemon(true);
        return t;
    });
    private final AtomicReference<ScheduledFuture<?>> pendingRetryTask = new AtomicReference<>();

    @PostConstruct
    public void loadBackupOnStartup() {
        try {
            if (Files.exists(BACKUP_FILE)) {
                MarketBackupSnapshot snapshot = mapper.readValue(BACKUP_FILE.toFile(), MarketBackupSnapshot.class);
                if (snapshot.getTopCoins() != null && !snapshot.getTopCoins().isEmpty()) {
                    topCoinsCache.set(snapshot.getTopCoins());
                }
                if (snapshot.getAllCoins() != null && !snapshot.getAllCoins().isEmpty()) {
                    allCryptoCache.set(snapshot.getAllCoins());
                }
                if (snapshot.getUsdToInrRate() != null && snapshot.getUsdToInrRate() > 0) {
                    usdToInrRateCache.set(snapshot.getUsdToInrRate());
                }
                log.info("Loaded market backup cache ({} top coins, {} total coins)",
                        topCoinsCache.get().size(), allCryptoCache.get().size());
            }
        } catch (Exception e) {
            log.warn("Could not load market backup file {}: {}", BACKUP_FILE, e.getMessage());
        }
    }

    @PreDestroy
    public void shutdownExecutors() {
        retryScheduler.shutdownNow();
        backupExecutor.shutdownNow();
    }

    @EventListener(ApplicationReadyEvent.class)
    public void initMarketCaches() {
        refreshMarketsWithRetry(0);
    }

    @Scheduled(cron = "0 0 0 * * *", zone = "Asia/Kolkata") // Once a day at 12:00 AM IST
    public void scheduledMarketRefresh() {
        refreshMarketsWithRetry(0);
    }

    private void refreshMarketsWithRetry(int attempt) {
        ScheduledFuture<?> prevTask = pendingRetryTask.getAndSet(null);
        if (prevTask != null && !prevTask.isDone()) {
            prevTask.cancel(false);
        }

        lastFetchSucceeded.set(false);
        fetchAndCacheExchangeRate()
                .onErrorResume(err -> {
                    log.error("Failed to fetch exchange rate cache (attempt {}): {}", attempt, err.getMessage());
                    return Mono.empty();
                })
                .then(fetchAndCacheTopCoins())
                .doFinally(signal -> {
                    if (lastFetchSucceeded.get()) {
                        saveBackupInBatchesAsync(
                                new ArrayList<>(topCoinsCache.get()),
                                new ArrayList<>(allCryptoCache.get()),
                                usdToInrRateCache.get());
                    } else if (attempt < MAX_REFRESH_RETRIES) {
                        int nextAttempt = attempt + 1;
                        log.warn("Market refresh failed (attempt {}). Serving existing/backup data; retrying in {} minutes ({}/{})",
                                attempt, RETRY_DELAY_MINUTES, nextAttempt, MAX_REFRESH_RETRIES);
                        ScheduledFuture<?> scheduled = retryScheduler.schedule(
                                () -> refreshMarketsWithRetry(nextAttempt),
                                RETRY_DELAY_MINUTES,
                                TimeUnit.MINUTES);
                        pendingRetryTask.set(scheduled);
                    } else {
                        log.error("All {} market refresh retries failed. Continuing to serve backup data until next 12:00 AM refresh.",
                                MAX_REFRESH_RETRIES);
                    }
                })
                .subscribe(
                        null,
                        err -> log.error("Unexpected error during market refresh (attempt {}): {}", attempt, err.getMessage()));
    }

    private void saveBackupInBatchesAsync(
            List<BinanceTickerDto> topCoins,
            List<CryptoDto> allCoins,
            Double usdToInrRate) {
        backupExecutor.submit(() -> {
            try {
                if (topCoins.isEmpty() && allCoins.isEmpty()) {
                    return;
                }
                List<CryptoDto> batchedAllCoins = new ArrayList<>(allCoins.size());
                for (int i = 0; i < allCoins.size(); i += BACKUP_BATCH_SIZE) {
                    int end = Math.min(i + BACKUP_BATCH_SIZE, allCoins.size());
                    batchedAllCoins.addAll(allCoins.subList(i, end));
                    if (end < allCoins.size()) {
                        Thread.sleep(25);
                    }
                }

                Files.createDirectories(BACKUP_FILE.getParent());
                MarketBackupSnapshot snapshot = new MarketBackupSnapshot();
                snapshot.setTopCoins(topCoins);
                snapshot.setAllCoins(batchedAllCoins);
                snapshot.setUsdToInrRate(usdToInrRate);
                snapshot.setUpdatedAt(Instant.now().toString());

                Path tempFile = BACKUP_FILE.resolveSibling(BACKUP_FILE.getFileName() + ".tmp");
                mapper.writeValue(tempFile.toFile(), snapshot);
                Files.move(tempFile, BACKUP_FILE, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
                log.info("Background backup updated ({} top coins, {} total coins)", topCoins.size(), batchedAllCoins.size());
            } catch (InterruptedException ie) {
                Thread.currentThread().interrupt();
            } catch (IOException e) {
                log.warn("Failed to write market backup file: {}", e.getMessage());
            }
        });
    }

    public Mono<Void> fetchAndCacheAllCryptoData() {
        return fetchAndCacheTopCoins();
    }

    public Mono<List<CryptoDto>> getAllCrptoData(int page, int perPage) {
        return ensureMarketsLoaded().then(Mono.fromSupplier(() -> {
            List<CryptoDto> allCoins = allCryptoCache.get();
            int start = (page - 1) * perPage;
            if (start >= allCoins.size()) {
                return Collections.emptyList();
            }
            int end = Math.min(start + perPage, allCoins.size());
            return allCoins.subList(start, end);
        }));
    }

    public Mono<List<CryptoDto>> searchCrypto(String query) {
        String lowerQuery = query.toLowerCase();
        return ensureMarketsLoaded().then(Mono.fromSupplier(() ->
                allCryptoCache.get().stream()
                        .filter(c -> (c.getName() != null && c.getName().toLowerCase().contains(lowerQuery)) ||
                                (c.getSymbol() != null && c.getSymbol().toLowerCase().contains(lowerQuery)))
                        .toList()));
    }

    @CircuitBreaker(name = "fetchAndCacheExchangeRate", fallbackMethod = "fetchAndCacheExchangeRateFallback")
    @Retry(name = "fetchAndCacheExchangeRate")
    public Mono<Void> fetchAndCacheExchangeRate() {
        log.info("Fetching USD to INR exchange rate...");
        return webClient.get()
                .uri(exchangeRateBaseUrl + "/v2/rate/USD/INR")
                .retrieve()
                .bodyToMono(String.class)
                .map(response -> {
                    try {
                        JsonNode json = mapper.readTree(response);
                        return json.get("rate").asDouble();
                    } catch (Exception e) {
                        throw new ExternalServiceException("Failed to parse exchange rate", e);
                    }
                })
                .timeout(Duration.ofSeconds(10))
                .doOnNext(rate -> {
                    if (rate != null) {
                        usdToInrRateCache.set(rate);
                        log.info("Successfully cached USD INR rate: {}", rate);
                    }
                })
                .then()
                .onErrorResume(this::fetchAndCacheExchangeRateFallback);
    }

    public Mono<Void> fetchAndCacheExchangeRateFallback(Throwable e) {
        log.error("Exchange rate service unavailable: {}", e.getMessage());
        return Mono.empty();
    }

    public Mono<Double> getUsdToInrRate() {
        Double rate = usdToInrRateCache.get();
        return Mono.just(rate);
    }

    @CircuitBreaker(name = "getHistoricalData", fallbackMethod = "getHistoricalDataFallback")
    @Retry(name = "getHistoricalData")
    @Cacheable(value = "historical-data", key = "'historical-v3-' + #symbol + '-' + #interval + '-' + #limit", cacheManager = "asyncCacheManager")
    public Mono<Map<String, Object>> getHistoricalData(String symbol, String interval, int limit) {
        return webClient.get()
                .uri(binanceBaseUrl + "/api/v3/klines?symbol={symbol}&interval={interval}&limit={limit}",
                        symbol.toUpperCase(), interval, limit)
                .retrieve()
                .bodyToMono(Object.class)
                .map(data -> {
                    String istTime = ZonedDateTime.now(ZoneId.of("Asia/Kolkata"))
                            .format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"));
                    Map<String, Object> response = new HashMap<>();
                    response.put("tickerData", data);
                    response.put("timestamp", istTime);
                    return response;
                })
                .timeout(Duration.ofSeconds(15))
                .cache(); // IMPORTANT: Converts the cold Mono into a hot one for actual reactive caching
    }

    public Mono<Map<String, Object>> getHistoricalDataFallback(String symbol, String interval, int limit,
            Throwable error) {
        log.error("Historical Data Error: {}", error.getMessage());
        String istTime = ZonedDateTime.now(ZoneId.of("Asia/Kolkata"))
                .format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"));
        Map<String, Object> errorMap = new HashMap<>();
        errorMap.put("tickerData", null);
        errorMap.put("timestamp", istTime);
        return Mono.just(errorMap);
    }

    @CircuitBreaker(name = "fetchAndCacheTopCoins", fallbackMethod = "fetchAndCacheTopCoinsFallback")
    @Retry(name = "fetchAndCacheTopCoins")
    public Mono<Void> fetchAndCacheTopCoins() {
        log.info("Fetching coin rankings from CoinPaprika and low-weight prices from Binance...");

        Mono<List<CoinPaprikaCoin>> paprikaCoinsMono = webClient.get()
                .uri("https://api.coinpaprika.com/v1/coins")
                .retrieve()
                .bodyToFlux(CoinPaprikaCoin.class)
                .filter(c -> c.isActive() && c.getRank() > 0 && c.getSymbol() != null && !c.getSymbol().isBlank())
                .sort(Comparator.comparingInt(CoinPaprikaCoin::getRank))
                .collectList()
                .timeout(Duration.ofSeconds(15));

        Mono<Map<String, Double>> binancePricesMono = webClient.get()
                .uri(binanceBaseUrl + "/api/v3/ticker/price")
                .retrieve()
                .bodyToFlux(BinancePriceDto.class)
                .filter(p -> p.getSymbol() != null
                        && p.getSymbol().endsWith("USDT")
                        && parseDoubleSafe(p.getPrice()) > 0)
                .collectMap(BinancePriceDto::getSymbol, p -> parseDoubleSafe(p.getPrice()))
                .timeout(Duration.ofSeconds(15));

        return Mono.zip(paprikaCoinsMono, binancePricesMono)
                .flatMap(tuple -> {
                    List<CoinPaprikaCoin> rankedCoins = tuple.getT1();
                    Map<String, Double> binanceUsdtPrices = tuple.getT2();

                    Map<String, CoinPaprikaCoin> uniqueBySymbol = new LinkedHashMap<>();
                    for (CoinPaprikaCoin coin : rankedCoins) {
                        String upperSym = coin.getSymbol().toUpperCase();
                        String binancePair = upperSym + "USDT";
                        if (binanceUsdtPrices.containsKey(binancePair) && !uniqueBySymbol.containsKey(upperSym)) {
                            uniqueBySymbol.put(upperSym, coin);
                        }
                    }

                    List<CoinPaprikaCoin> matchedCoins = new ArrayList<>(uniqueBySymbol.values());
                    if (matchedCoins.isEmpty()) {
                        return Mono.empty();
                    }

                    List<String> top12Pairs = matchedCoins.stream()
                            .limit(12)
                            .map(c -> c.getSymbol().toUpperCase() + "USDT")
                            .toList();

                    try {
                        String symbolsJson = mapper.writeValueAsString(top12Pairs);
                        return webClient.get()
                                .uri(binanceBaseUrl + "/api/v3/ticker/24hr?symbols={symbols}", symbolsJson)
                                .retrieve()
                                .bodyToFlux(BinanceTickerDto.class)
                                .collectList()
                                .timeout(Duration.ofSeconds(15))
                                .doOnNext(topTickers -> {
                                    Map<String, BinanceTickerDto> tickerMap = new HashMap<>();
                                    for (BinanceTickerDto t : topTickers) {
                                        if (t.getSymbol() == null) continue;
                                        String base = t.getSymbol().substring(0, t.getSymbol().length() - 4);
                                        CoinPaprikaCoin meta = uniqueBySymbol.get(base);
                                        t.setName(meta != null ? meta.getName() : base);
                                        t.setImage(imageBaseUrl + base.toLowerCase() + "?token=" + imageToken);
                                        tickerMap.put(t.getSymbol(), t);
                                    }

                                    List<BinanceTickerDto> orderedTop12 = top12Pairs.stream()
                                            .map(tickerMap::get)
                                            .filter(t -> t != null)
                                            .toList();

                                    topCoinsCache.set(orderedTop12);
                                    allCryptoCache.set(buildCryptoListFromPaprikaAndBinance(
                                            matchedCoins, binanceUsdtPrices, tickerMap));
                                    lastFetchSucceeded.set(true);
                                    log.info("Cached top {} coins (weight 4) and {} total Binance-tradable markets",
                                            orderedTop12.size(), matchedCoins.size());
                                })
                                .then();
                    } catch (Exception e) {
                        return Mono.error(e);
                    }
                })
                .onErrorResume(this::fetchAndCacheTopCoinsFallback);
    }

    private List<CryptoDto> buildCryptoListFromPaprikaAndBinance(
            List<CoinPaprikaCoin> coins,
            Map<String, Double> binanceUsdtPrices,
            Map<String, BinanceTickerDto> topTickerMap) {
        double inrRate = usdToInrRateCache.get();
        Instant now = Instant.now();
        List<CryptoDto> result = new ArrayList<>(coins.size());

        for (int i = 0; i < coins.size(); i++) {
            CoinPaprikaCoin coin = coins.get(i);
            String baseSymbol = coin.getSymbol().toUpperCase();
            String pair = baseSymbol + "USDT";
            BinanceTickerDto topTicker = topTickerMap.get(pair);

            double usdPrice = topTicker != null
                    ? parseDoubleSafe(topTicker.getLastPrice())
                    : binanceUsdtPrices.getOrDefault(pair, 0.0);

            CryptoDto dto = new CryptoDto();
            dto.setId(baseSymbol.toLowerCase());
            dto.setSymbol(baseSymbol.toLowerCase());
            dto.setName(coin.getName());
            dto.setImage(imageBaseUrl + baseSymbol.toLowerCase() + "?token=" + imageToken);
            dto.setCurrentPrice(usdPrice * inrRate);
            dto.setHigh24h(topTicker != null ? parseDoubleSafe(topTicker.getHighPrice()) * inrRate : 0.0);
            dto.setLow24h(topTicker != null ? parseDoubleSafe(topTicker.getLowPrice()) * inrRate : 0.0);
            dto.setPriceChangePercentage24h(topTicker != null ? parseDoubleSafe(topTicker.getPriceChangePercent()) : 0.0);
            dto.setMarketCap(topTicker != null ? Math.round(topTicker.getQuoteVolume() * inrRate) : 0L);
            dto.setMarketCapRank(coin.getRank());
            dto.setLastUpdated(now);
            result.add(dto);
        }
        return result;
    }

    private static class CoinPaprikaCoin {
        private String id;
        private String name;
        private String symbol;
        private int rank;
        @com.fasterxml.jackson.annotation.JsonProperty("is_active")
        private boolean active;

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getName() { return name; }
        public void setName(String name) { this.name = name; }
        public String getSymbol() { return symbol; }
        public void setSymbol(String symbol) { this.symbol = symbol; }
        public int getRank() { return rank; }
        public void setRank(int rank) { this.rank = rank; }
        public boolean isActive() { return active; }
        public void setActive(boolean active) { this.active = active; }
    }

    private static class BinancePriceDto {
        private String symbol;
        private String price;

        public String getSymbol() { return symbol; }
        public void setSymbol(String symbol) { this.symbol = symbol; }
        public String getPrice() { return price; }
        public void setPrice(String price) { this.price = price; }
    }

    private static class CoinPaprikaTicker {
        private String name;
        private String symbol;
        private int rank;
        private Map<String, CoinPaprikaUsdQuote> quotes;

        public String getName() { return name; }
        public void setName(String name) { this.name = name; }
        public String getSymbol() { return symbol; }
        public void setSymbol(String symbol) { this.symbol = symbol; }
        public int getRank() { return rank; }
        public void setRank(int rank) { this.rank = rank; }
        public Map<String, CoinPaprikaUsdQuote> getQuotes() { return quotes; }
        public void setQuotes(Map<String, CoinPaprikaUsdQuote> quotes) { this.quotes = quotes; }
    }

    private static class CoinPaprikaUsdQuote {
        private double price;
        @com.fasterxml.jackson.annotation.JsonProperty("volume_24h")
        private double volume24h;
        @com.fasterxml.jackson.annotation.JsonProperty("market_cap")
        private double marketCap;
        @com.fasterxml.jackson.annotation.JsonProperty("percent_change_24h")
        private double percentChange24h;

        public double getPrice() { return price; }
        public void setPrice(double price) { this.price = price; }
        public double getVolume24h() { return volume24h; }
        public void setVolume24h(double volume24h) { this.volume24h = volume24h; }
        public double getMarketCap() { return marketCap; }
        public void setMarketCap(double marketCap) { this.marketCap = marketCap; }
        public double getPercentChange24h() { return percentChange24h; }
        public void setPercentChange24h(double percentChange24h) { this.percentChange24h = percentChange24h; }
    }

    private static class MarketBackupSnapshot {
        private List<BinanceTickerDto> topCoins;
        private List<CryptoDto> allCoins;
        private Double usdToInrRate;
        private String updatedAt;

        public List<BinanceTickerDto> getTopCoins() { return topCoins; }
        public void setTopCoins(List<BinanceTickerDto> topCoins) { this.topCoins = topCoins; }
        public List<CryptoDto> getAllCoins() { return allCoins; }
        public void setAllCoins(List<CryptoDto> allCoins) { this.allCoins = allCoins; }
        public Double getUsdToInrRate() { return usdToInrRate; }
        public void setUsdToInrRate(Double usdToInrRate) { this.usdToInrRate = usdToInrRate; }
        public String getUpdatedAt() { return updatedAt; }
        public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }
    }

    private double parseDoubleSafe(String value) {
        if (value == null || value.isBlank()) {
            return 0.0;
        }
        try {
            return Double.parseDouble(value);
        } catch (NumberFormatException e) {
            return 0.0;
        }
    }

    private Mono<Void> ensureMarketsLoaded() {
        if (!topCoinsCache.get().isEmpty() && !allCryptoCache.get().isEmpty()) {
            return Mono.empty();
        }
        long now = System.currentTimeMillis();
        long prev = lastMarketFetchAttemptMs.get();
        if (now - prev < 60_000 || !lastMarketFetchAttemptMs.compareAndSet(prev, now)) {
            return Mono.empty();
        }
        return fetchAndCacheExchangeRate()
                .onErrorResume(err -> Mono.empty())
                .then(fetchAndCacheTopCoins());
    }

    public Mono<Void> fetchAndCacheTopCoinsFallback(Throwable error) {
        log.error("Binance unavailable ({}: {}), falling back to CoinPaprika /v1/tickers...",
                binanceBaseUrl, error.getMessage());
        return webClient.get()
                .uri("https://api.coinpaprika.com/v1/tickers")
                .retrieve()
                .bodyToFlux(CoinPaprikaTicker.class)
                .filter(t -> t.getRank() > 0
                        && t.getSymbol() != null
                        && !t.getSymbol().equalsIgnoreCase("USDT")
                        && t.getQuotes() != null
                        && t.getQuotes().get("USD") != null
                        && t.getQuotes().get("USD").getPrice() > 0)
                .sort(Comparator.comparingInt(CoinPaprikaTicker::getRank))
                .take(250)
                .collectList()
                .timeout(Duration.ofSeconds(15))
                .doOnNext(tickers -> {
                    if (tickers == null || tickers.isEmpty()) {
                        return;
                    }
                    double inrRate = usdToInrRateCache.get();
                    Instant now = Instant.now();

                    List<BinanceTickerDto> top12 = new ArrayList<>(12);
                    List<CryptoDto> allList = new ArrayList<>(tickers.size());

                    for (CoinPaprikaTicker pt : tickers) {
                        CoinPaprikaUsdQuote usd = pt.getQuotes().get("USD");
                        String upperSym = pt.getSymbol().toUpperCase();
                        String iconUrl = imageBaseUrl + upperSym.toLowerCase() + "?token=" + imageToken;

                        if (top12.size() < 12) {
                            BinanceTickerDto bt = new BinanceTickerDto();
                            bt.setSymbol(upperSym + "USDT");
                            bt.setName(pt.getName() != null ? pt.getName() : upperSym);
                            bt.setImage(iconUrl);
                            bt.setLastPrice(String.valueOf(usd.getPrice()));
                            bt.setPriceChangePercent(String.valueOf(usd.getPercentChange24h()));
                            bt.setQuoteVolume(usd.getVolume24h());
                            top12.add(bt);
                        }

                        CryptoDto cd = new CryptoDto();
                        cd.setId(upperSym.toLowerCase());
                        cd.setSymbol(upperSym.toLowerCase());
                        cd.setName(pt.getName() != null ? pt.getName() : upperSym);
                        cd.setImage(iconUrl);
                        cd.setCurrentPrice(usd.getPrice() * inrRate);
                        cd.setHigh24h(0.0);
                        cd.setLow24h(0.0);
                        cd.setPriceChangePercentage24h(usd.getPercentChange24h());
                        cd.setMarketCap(Math.round(usd.getMarketCap() * inrRate));
                        cd.setMarketCapRank(pt.getRank());
                        cd.setLastUpdated(now);
                        allList.add(cd);
                    }

                    topCoinsCache.set(top12);
                    allCryptoCache.set(allList);
                    lastFetchSucceeded.set(true);
                    log.info("CoinPaprika fallback cached {} top coins and {} total markets",
                            top12.size(), allList.size());
                })
                .onErrorResume(paprikaErr -> {
                    log.error("CoinPaprika /v1/tickers fallback also failed: {}", paprikaErr.getMessage());
                    return Mono.empty();
                })
                .then();
    }

    public Mono<List<BinanceTickerDto>> getBinanceTopCoins() {
        return ensureMarketsLoaded().then(Mono.fromSupplier(topCoinsCache::get));
    }
}
