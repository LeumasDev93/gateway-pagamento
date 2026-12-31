package cv.gateway.sisp;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

/** Valores calculados com a implementação já usada na BarberGo. */
class FingerprintTest {
    @Test
    void request() {
        assertEquals("q3gQLpfZOqti2UaciqSNbG1TCCT64Otjsn4ECM8L0Gys4o28/6g7q7RmLIxx6stvJAClL/CD4GG0TJLT1DURAw==",
                Fingerprint.request("cod", new Fingerprint.Request("2026-12-31 10:00:00", "1500.50", "R1", "S1", "90000000", "132", "1")));
    }

    @Test
    void response() {
        assertEquals("WdMKyyydQO9IJzbfihvHC+zCeWB+ZFZha4udjokmVEtpQ/iUkFSjYqOfgW6Mxvu1h1sEPkvI04RhFDcx3QUoVQ==",
                Fingerprint.response("cod", new Fingerprint.Response("8", "0001", "77", "R1", "S1", "1500.50", "M1", "424242******4242", "C", "2026-12-31 10:01:00",
                        "00123", "045", "Recibo é", " x ", "9")));
    }

    @Test
    void maskPan() {
        assertEquals("424242••••4242", Fingerprint.maskPan("4242424242424242"));
    }
}
