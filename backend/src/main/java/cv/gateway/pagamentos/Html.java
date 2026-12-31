package cv.gateway.pagamentos;

import java.math.BigDecimal;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.util.HtmlUtils;

/** Páginas do checkout, vistas pelo cliente final. Iguais para todas as empresas: só mudam o nome e o montante. */
public final class Html {
    private Html() {}

    private static final String MARCA = """
            <svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#0b5c73"/>\
            <path d="M8 5h16v21l-2.67-2.4L18.67 26 16 23.6 13.33 26l-2.66-2.4L8 26Z" fill="#fff"/>\
            <path d="m11.6 13.6 3.2 3.2 5.8-6.4" fill="none" stroke="#f3a712" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>""";

    private static final String CADEADO = """
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">\
            <rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>""";

    private static final String CSS = """
            @font-face{font-family:Archivo;src:url(/fontes/archivo.woff2) format("woff2");font-weight:100 900;font-display:swap}
            *{box-sizing:border-box}
            body{font-family:Archivo,system-ui,sans-serif;background:#eff4f4;color:#14212b;margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px 16px;-webkit-font-smoothing:antialiased}
            main{background:#fff;border-radius:16px;max-width:420px;width:100%;overflow:hidden;box-shadow:0 1px 2px rgba(20,33,43,.06),0 12px 32px rgba(20,33,43,.10)}
            .topo{background:#0b5c73;color:#fff;padding:26px 28px 28px;position:relative;overflow:hidden}
            .topo:after{content:"";position:absolute;right:-70px;top:-90px;width:230px;height:230px;border-radius:50%;background:#0f6c86}
            .topo>*{position:relative;z-index:1}
            .logo{display:block;width:56px;height:56px;object-fit:contain;background:#fff;border-radius:14px;padding:6px;margin:0 0 16px}
            .rotulo{font-size:14px;color:rgba(255,255,255,.85);margin:0 0 4px}
            .empresa{font-size:19px;font-weight:700;line-height:1.25;margin:0;overflow-wrap:anywhere}
            .valor{font-size:44px;font-weight:800;line-height:1;margin:22px 0 0;white-space:nowrap;font-variant-numeric:tabular-nums}
            .valor small{font-size:19px;font-weight:700;color:rgba(255,255,255,.85)}
            .faixa{background:#f3a712;color:#14212b;font-size:14px;font-weight:700;margin:0;padding:9px 28px}
            .corpo{padding:24px 28px 28px}
            h1{font-size:22px;font-weight:800;line-height:1.2;margin:0 0 8px}
            p{margin:0 0 12px;line-height:1.5}
            .suave{color:#55656f;font-size:15px}
            dl{margin:0 0 20px;border-top:1px solid #d3dcdf}
            dl div{display:flex;justify-content:space-between;gap:20px;padding:11px 0;border-bottom:1px solid #d3dcdf;font-size:15px}
            dt{color:#55656f}dd{margin:0;font-weight:600;text-align:right;overflow-wrap:anywhere;min-width:0}
            .espera{display:flex;align-items:center;gap:12px;margin:0 0 18px;font-weight:600}
            .roda{width:22px;height:22px;flex:none;border-radius:50%;border:3px solid #d3dcdf;border-top-color:#0b5c73;animation:roda .8s linear infinite}
            @keyframes roda{to{transform:rotate(360deg)}}
            @media (prefers-reduced-motion:reduce){.roda{animation:none}}
            form{margin:0}
            button{font:inherit;width:100%;min-height:48px;padding:12px 16px;border-radius:10px;border:1px solid #b3c0c6;background:#fff;color:#0b5c73;font-size:16px;font-weight:600;cursor:pointer;margin-top:10px}
            button:hover{background:#eff4f4}
            button.primary{background:#0b5c73;border-color:#0b5c73;color:#fff}
            button.primary:hover{background:#084557}
            button:focus-visible{outline:3px solid #0b5c73;outline-offset:2px}
            footer{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;margin-top:18px;color:#55656f;font-size:13px;text-align:center}
            footer span{display:inline-flex;align-items:center;gap:6px}
            footer b{color:#14212b;font-weight:700}""";

    static String esc(String v) {
        return HtmlUtils.htmlEscape(v, "UTF-8");
    }

    /** 1500 fica "1 500" e 320.5 fica "320,50", como no painel. */
    static String valor(String amount) {
        try {
            BigDecimal v = new BigDecimal(amount);
            var symbols = new DecimalFormatSymbols(Locale.ROOT);
            symbols.setGroupingSeparator('\u00a0');
            symbols.setDecimalSeparator(',');
            return new DecimalFormat(v.stripTrailingZeros().scale() <= 0 ? "#,##0" : "#,##0.00", symbols).format(v);
        } catch (NumberFormatException e) {
            return amount;
        }
    }

    /** Cabeçalho com a quem se paga e quanto. */
    static String topo(String company, String amount) {
        return topo(company, amount, null);
    }

    /** Com o logótipo da empresa por cima do nome. Se a empresa não tiver logótipo, a imagem tira-se a si própria. */
    static String topo(String company, String amount, String logo) {
        return "<div class=\"topo\">" + (logo == null ? "" : "<img class=\"logo\" src=\"" + esc(logo) + "\" alt=\"\" onerror=\"this.remove()\">")
                + (company == null ? "" : "<p class=\"rotulo\">Pagamento a</p><p class=\"empresa\">" + esc(company) + "</p>")
                + "<p class=\"valor\">" + esc(valor(amount)) + " <small>CVE</small></p></div>";
    }

    /** Linhas de detalhe: nome e valor alternados. As vazias não aparecem. */
    static String linhas(String... pairs) {
        var out = new StringBuilder();
        for (int i = 0; i < pairs.length; i += 2)
            if (pairs[i + 1] != null && !pairs[i + 1].isBlank()) out.append("<div><dt>").append(esc(pairs[i])).append("</dt><dd>").append(esc(pairs[i + 1])).append("</dd></div>");
        return out.isEmpty() ? "" : "<dl>" + out + "</dl>";
    }

    static String corpo(String html) {
        return "<div class=\"corpo\">" + html + "</div>";
    }

    static ResponseEntity<String> page(int status, String title, String body) {
        return ResponseEntity.status(status).contentType(MediaType.parseMediaType("text/html;charset=UTF-8")).body(
                "<!DOCTYPE html><html lang=\"pt\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"robots\" content=\"noindex\"><title>"
                        + esc(title) + "</title><style>" + CSS + "</style></head><body><main>" + body + "</main><footer><span>" + CADEADO
                        + "Pagamento seguro pela rede Vinti4</span><span>" + MARCA + "<b>Gateway SISP</b></span></footer></body></html>");
    }

    public static ResponseEntity<String> message(int status, String title, String text) {
        return page(status, title, corpo("<h1>" + esc(title) + "</h1><p class=\"suave\" style=\"margin:0\">" + esc(text) + "</p>"));
    }

    static String form(String id, String action, Map<String, String> fields, String button) {
        return "<form id=\"" + id + "\" method=\"post\" action=\"" + esc(action) + "\" accept-charset=\"UTF-8\">"
                + fields.entrySet().stream().map(e -> "<input type=\"hidden\" name=\"" + esc(e.getKey()) + "\" value=\"" + esc(e.getValue()) + "\">").collect(Collectors.joining())
                + button + "</form>";
    }
}
