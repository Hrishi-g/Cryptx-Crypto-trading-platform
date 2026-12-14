package com.project.cryptx.websocket;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import reactor.core.Disposable;
import reactor.netty.http.client.HttpClient;
import reactor.netty.http.client.WebsocketClientSpec;
import reactor.util.retry.Retry;
import io.netty.resolver.DefaultAddressResolverGroup;
import lombok.extern.slf4j.Slf4j;

import java.time.Duration;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Component
public class BinanceWebSocketHandler extends TextWebSocketHandler {

    @Value("${crypto-base-url.binance-websocket}")
    private String binanceWebSocketUrl;

    private final Map<String, Set<WebSocketSession>> symbolSessions = new ConcurrentHashMap<>();
    private final Map<String, Disposable> symbolConnections = new ConcurrentHashMap<>();
    private final Map<String, String> sessionSymbols = new ConcurrentHashMap<>();
    private final Map<String, WebSocketSession> safeSessions = new ConcurrentHashMap<>();

    private final HttpClient httpClient = HttpClient.create()
            .resolver(DefaultAddressResolverGroup.INSTANCE);

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        String path = session.getUri() != null ? session.getUri().getPath() : "";
        String rawSymbol = path.substring(path.lastIndexOf('/') + 1);

        if (rawSymbol == null || rawSymbol.isBlank()) {
            session.close();
            return;
        }

        String symbol = rawSymbol.toLowerCase();
        WebSocketSession safeSession = new ConcurrentWebSocketSessionDecorator(session, 10_000, 64 * 1024);

        safeSessions.put(session.getId(), safeSession);
        sessionSymbols.put(session.getId(), symbol);
        symbolSessions.computeIfAbsent(symbol, k -> ConcurrentHashMap.newKeySet()).add(safeSession);

        symbolConnections.computeIfAbsent(symbol, this::openBinanceStream);
    }

    private Disposable openBinanceStream(String symbol) {
        String binanceUrl = binanceWebSocketUrl + symbol + "@ticker";
        log.info("BRIDGE ATTEMPT (shared stream): {} -> {}", symbol, binanceUrl);

        return httpClient
                .websocket(WebsocketClientSpec.builder().build())
                .uri(binanceUrl)
                .handle((inbound, outbound) -> {
                    log.info("BRIDGE CONNECTED to Binance for: {}", symbol);
                    return inbound.receive()
                            .asString()
                            .doOnNext(message -> broadcast(symbol, message))
                            .doOnTerminate(() -> log.info("Binance Stream Terminated for: {}", symbol))
                            .then();
                })
                .doOnError(err -> log.error("Binance Connection FAILED for {}: {}", symbol, err.getMessage(), err))
                .retryWhen(Retry.backoff(10, Duration.ofSeconds(2))
                        .filter(err -> hasSubscribers(symbol))
                        .doBeforeRetry(retrySignal -> log.info("Retrying Binance connection for {}...", symbol)))
                .subscribe();
    }

    private void broadcast(String symbol, String message) {
        Set<WebSocketSession> subscribers = symbolSessions.get(symbol);
        if (subscribers == null || subscribers.isEmpty()) {
            return;
        }
        TextMessage textMessage = new TextMessage(message);
        for (WebSocketSession subscriber : subscribers) {
            if (!subscriber.isOpen()) {
                subscribers.remove(subscriber);
                continue;
            }
            try {
                subscriber.sendMessage(textMessage);
            } catch (Exception e) {
                log.error("Forward Error for session {}: {}", subscriber.getId(), e.getMessage());
            }
        }
    }

    private boolean hasSubscribers(String symbol) {
        Set<WebSocketSession> subscribers = symbolSessions.get(symbol);
        return subscribers != null && !subscribers.isEmpty();
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) throws Exception {
        String sessionId = session.getId();
        String symbol = sessionSymbols.remove(sessionId);
        WebSocketSession safeSession = safeSessions.remove(sessionId);

        if (symbol == null || safeSession == null) {
            return;
        }

        symbolSessions.computeIfPresent(symbol, (key, subscribers) -> {
            subscribers.remove(safeSession);
            if (subscribers.isEmpty()) {
                Disposable connection = symbolConnections.remove(key);
                if (connection != null && !connection.isDisposed()) {
                    connection.dispose();
                    log.info("Closed shared Binance stream for symbol: {} (no remaining subscribers)", key);
                }
                return null;
            }
            return subscribers;
        });
    }
}
