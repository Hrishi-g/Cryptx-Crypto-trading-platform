package com.project.cryptx.config;

import java.util.Arrays;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.annotation.Pointcut;
import org.springframework.stereotype.Component;
import lombok.extern.slf4j.Slf4j;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

@Aspect
@Component
@Slf4j
public class LoggingAspect {

    private static final long SLOW_CALL_THRESHOLD_MS = 1000L;

    @Pointcut("within(com.project.cryptx.controller..*) || within(com.project.cryptx.service..*)")
    public void applicationPackagePointcut() {
    }

    @Around("applicationPackagePointcut()")
    public Object logAround(ProceedingJoinPoint joinPoint) throws Throwable {
        String methodName = joinPoint.getSignature().toShortString();
        if (log.isDebugEnabled()) {
            log.debug("Enter: {} with argument[s] = {}", methodName, Arrays.toString(joinPoint.getArgs()));
        }

        long start = System.currentTimeMillis();
        try {
            Object result = joinPoint.proceed();

            if (result instanceof Mono) {
                return ((Mono<?>) result)
                        .doOnSuccess(val -> logCompletion(methodName, start, true))
                        .doOnError(err -> log.error("Exception (Async Mono) in {}: {}", methodName, err.getMessage()));
            } else if (result instanceof Flux) {
                return ((Flux<?>) result)
                        .doOnComplete(() -> logCompletion(methodName, start, true))
                        .doOnError(err -> log.error("Exception (Async Flux) in {}: {}", methodName, err.getMessage()));
            } else {
                logCompletion(methodName, start, false);
                return result;
            }
        } catch (Throwable e) {
            log.error("Exception in {}: {}", methodName, e.getMessage());
            throw e;
        }
    }

    private void logCompletion(String methodName, long startMs, boolean async) {
        long duration = System.currentTimeMillis() - startMs;
        if (duration >= SLOW_CALL_THRESHOLD_MS) {
            log.warn("Slow {}{}: {} took {} ms", async ? "async " : "", "call", methodName, duration);
        } else if (log.isDebugEnabled()) {
            log.debug("Exit{}: {} (took {} ms)", async ? " (Async)" : "", methodName, duration);
        }
    }
}
