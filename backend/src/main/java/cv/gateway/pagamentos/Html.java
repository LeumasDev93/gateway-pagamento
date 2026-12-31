package cv.gateway.pagamentos;

import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.util.HtmlUtils;

/** Páginas simples do checkout, vistas pelo cliente final. */
public final class Html {
    private Html() {}

    static String esc(String v) {
        return HtmlUtils.htmlEscape(v, "UTF-8");
    }

    static ResponseEntity<String> page(int status, String title, String body) {
        return ResponseEntity.status(status).contentType(MediaType.parseMediaType("text/html;charset=UTF-8")).body("""
                <!DOCTYPE html><html lang="pt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>%s</title>
                <style>body{font-family:system-ui,sans-serif;background:#f4f6f8;color:#14212b;margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center}
                main{background:#fff;border:1px solid #dde3e8;border-radius:12px;padding:28px;margin:16px;max-width:380px;width:100%%;box-sizing:border-box}
                h1{font-size:20px;margin:0 0 8px}p{margin:0 0 12px;line-height:1.5}form{margin:0}
                button{width:100%%;padding:13px;border-radius:8px;border:1px solid #c3ccd4;background:#fff;font-size:15px;cursor:pointer;margin-top:8px}
                button.primary{background:#0b5c73;border-color:#0b5c73;color:#fff}</style></head><body><main>%s</main></body></html>""".formatted(esc(title), body));
    }

    public static ResponseEntity<String> message(int status, String title, String text) {
        return page(status, title, "<h1>" + esc(title) + "</h1><p>" + esc(text) + "</p>");
    }

    static String form(String id, String action, Map<String, String> fields, String button) {
        return "<form id=\"" + id + "\" method=\"post\" action=\"" + esc(action) + "\" accept-charset=\"UTF-8\">"
                + fields.entrySet().stream().map(e -> "<input type=\"hidden\" name=\"" + esc(e.getKey()) + "\" value=\"" + esc(e.getValue()) + "\">").collect(Collectors.joining())
                + button + "</form>";
    }
}
