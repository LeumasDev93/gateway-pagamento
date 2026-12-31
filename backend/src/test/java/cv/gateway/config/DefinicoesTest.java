package cv.gateway.config;

import static org.junit.jupiter.api.Assertions.*;

import cv.gateway.config.Definicoes.Portal;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class DefinicoesTest {
    private static final Portal VAZIO = new Portal(null, null, null, null, null);

    @Test
    void usaAsVariaveisEnquantoNaoHaLigacaoGuardada() {
        assertEquals(new Portal("https://portal.exemplo.cv", "gateway-painel", null, null, null), Definicoes.comInicial(VAZIO, " https://portal.exemplo.cv/ ", " gateway-painel "));
        var guardado = new Portal("https://outro.exemplo.cv", "x-painel", "x-api", "c1", "c2");
        assertSame(guardado, Definicoes.comInicial(guardado, "https://portal.exemplo.cv", "gateway-painel"));
    }

    @ParameterizedTest
    @CsvSource(value = {"'',gateway-painel", "https://portal.exemplo.cv,''", "http://portal.exemplo.cv,gateway-painel", "https://portal.exemplo.cv/caminho,gateway-painel",
        "https://a:b@portal.exemplo.cv,gateway-painel", "https://portal.exemplo.cv,a b", "portal.exemplo.cv,gateway-painel"})
    void ignoraVariaveisInvalidas(String url, String app) {
        assertSame(VAZIO, Definicoes.comInicial(VAZIO, url, app));
    }
}
