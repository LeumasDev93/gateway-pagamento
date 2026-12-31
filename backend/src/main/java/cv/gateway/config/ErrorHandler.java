package cv.gateway.config;

import cv.gateway.portal360.Monitor360;
import java.util.Map;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestControllerAdvice
public class ErrorHandler {
    private static final Logger log = LoggerFactory.getLogger(ErrorHandler.class);

    private static ResponseEntity<Map<String, String>> error(int status, String message) {
        return ResponseEntity.status(status).body(Map.of("error", message));
    }

    @ExceptionHandler
    ResponseEntity<?> gateway(GatewayException e) {
        return error(e.status(), e.getMessage());
    }

    @ExceptionHandler
    ResponseEntity<?> invalid(MethodArgumentNotValidException e) {
        return error(400, e.getFieldErrors().stream().map(f -> f.getField() + ": " + f.getDefaultMessage()).sorted().collect(Collectors.joining("; ")));
    }

    @ExceptionHandler
    ResponseEntity<?> unreadable(HttpMessageNotReadableException e) {
        return error(400, "JSON inválido ou com tipos errados.");
    }

    @ExceptionHandler
    ResponseEntity<?> mismatch(MethodArgumentTypeMismatchException e) {
        return error(400, "Parâmetro inválido: " + e.getName());
    }

    @ExceptionHandler
    ResponseEntity<?> other(Exception e) {
        if (e instanceof ErrorResponse r) return error(r.getStatusCode().value(), "Pedido inválido.");
        log.error("Erro inesperado", e);
        Monitor360.erro(e);
        return error(500, "Erro interno.");
    }
}
