package com.project.cryptx.controller;

import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.project.cryptx.dto.BinanceTickerDto;
import com.project.cryptx.dto.CryptoDto;
import com.project.cryptx.service.HomeCumCryptocoinService;

import reactor.core.publisher.Mono;

@RestController
@RequestMapping("/home/crypto")
public class HomeCumCryptocoinController {

    private final HomeCumCryptocoinService homeService;

    public HomeCumCryptocoinController(HomeCumCryptocoinService homeService) {
        this.homeService = homeService;
    }

    @GetMapping("/top-crypto")
    public Mono<ResponseEntity<List<BinanceTickerDto>>> getBinanceTopCoins() {
        return homeService.getBinanceTopCoins()
                .map(ResponseEntity::ok);
    }

    @GetMapping("/all-crypto")
    public Mono<ResponseEntity<List<CryptoDto>>> getAllCrptoData(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int perPage,
            @RequestParam(required = false) String query) {

        Mono<List<CryptoDto>> dataMono;
        if (query != null && !query.isEmpty()) {
            dataMono = homeService.searchCrypto(query);
        } else {
            dataMono = homeService.getAllCrptoData(page, perPage);
        }
        return dataMono.map(ResponseEntity::ok);
    }

    @GetMapping("/exchange-rate")
    public Mono<ResponseEntity<Double>> getExchangeRate() {
        return homeService.getUsdToInrRate()
                .map(ResponseEntity::ok);
    }

    @GetMapping("/historical-data")
    public Mono<ResponseEntity<Object>> getHistoricalData(
            @RequestParam String symbol,
            @RequestParam(defaultValue = "1m") String interval,
            @RequestParam(defaultValue = "100") int limit) {
        return homeService.getHistoricalData(symbol, interval, limit)
                .map(ResponseEntity::ok);
    }
}
