import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Objects;
import java.util.concurrent.Executors;

/** Local teaching tool: serve the UI, watch one Java source file, publish recordings. */
public class ObjectBrowser {
    private static volatile String publication = "{}";
    private static long publishedRevision;
    private static volatile Path source;
    private static Path initialDirectory;
    private static Path projectDirectory;
    private static final Object sourceLock = new Object();
    private static volatile long selection = 0;
    private static final Path VIZ_MODULE = Path.of(
            "node_modules", "@viz-js", "viz", "lib", "viz-standalone.mjs");
    private static final Path LOCAL_VIZ_MODULE = Path.of("web", "vendor", "viz-standalone.mjs");

    public static void main(String[] args) throws Exception {
        if (args.length < 1 || args.length > 2) {
            System.err.println("Usage: java ObjectBrowser Experiment.java [port]");
            return;
        }
        source = Path.of(args[0]).toAbsolutePath().normalize();
        initialDirectory = source.getParent().toRealPath();
        projectDirectory = Path.of("").toRealPath();
        source = source.toRealPath();
        int port = args.length == 2 ? Integer.parseInt(args[1]) : 8080;
        HttpServer server = HttpServer.create(
                new InetSocketAddress(InetAddress.getLoopbackAddress(), port), 0);
        server.setExecutor(Executors.newCachedThreadPool());
        server.createContext("/", ObjectBrowser::serveAsset);
        server.createContext("/capabilities", exchange -> respond(exchange, "application/json",
                "{\"viz\":" + Files.isRegularFile(vizModule()) + "}"));
        server.createContext("/render", ObjectBrowser::render);
        server.createContext("/data", exchange -> respond(exchange, "application/json", publication));
        server.createContext("/save", ObjectBrowser::save);
        server.createContext("/files", ObjectBrowser::listFiles);
        server.createContext("/open", ObjectBrowser::openFile);
        server.start();
        System.out.println("ObjectBrowser: http://localhost:" + server.getAddress().getPort()
                + " — " + source);
        watchSource();
    }

    private static Path vizModule() {
        return Files.isRegularFile(LOCAL_VIZ_MODULE) ? LOCAL_VIZ_MODULE : VIZ_MODULE;
    }

    /** Serve only explicitly named assets, not arbitrary paths on the local disk. */
    private static void serveAsset(HttpExchange exchange) throws IOException {
        String path = exchange.getRequestURI().getPath();
        Path file = switch (path) {
            case "/" -> Path.of("web", "index.html");
            case "/app.js", "/graph-model.js", "/layout.js", "/renderer.js", "/style.css" ->
                    Path.of("web", path.substring(1));
            case "/vendor/viz-standalone.mjs" -> vizModule();
            default -> null;
        };
        if (file == null || !Files.isRegularFile(file)) {
            exchange.sendResponseHeaders(404, -1);
            exchange.close();
            return;
        }
        String name = file.getFileName().toString();
        String type = name.endsWith(".css") ? "text/css"
                : name.endsWith(".js") || name.endsWith(".mjs") ? "text/javascript" : "text/html";
        respond(exchange, type, Files.readString(file, StandardCharsets.UTF_8));
    }

    private static boolean binaryPost(HttpExchange exchange) throws IOException {
        if (exchange.getRequestMethod().equals("POST") && "application/octet-stream".equals(
                exchange.getRequestHeaders().getFirst("Content-Type"))) {
            return true;
        }
        exchange.sendResponseHeaders(405, -1);
        exchange.close();
        return false;
    }

    private static void render(HttpExchange exchange) throws IOException {
        if (!binaryPost(exchange)) return;
        try {
            byte[] input = exchange.getRequestBody().readNBytes(500_001);
            if (input.length > 500_000) throw new IOException("DOT zu groß");
            String mode = exchange.getRequestURI().getQuery();
            if ("measure".equals(mode)) {
                respond(exchange, "application/json", Graphviz.measure(input));
            } else {
                respond(exchange, "image/svg+xml", Graphviz.render(input, "fixed".equals(mode)));
            }
        } catch (Exception ex) {
            respond(exchange, 400, "text/plain", ex.toString());
        }
    }

    private static void save(HttpExchange exchange) throws IOException {
        if (!binaryPost(exchange)) return;
        try {
            byte[] body = exchange.getRequestBody().readNBytes(2_000_001);
            if (body.length > 2_000_000) throw new IOException("Datei zu groß");
            synchronized (sourceLock) {
                if (!Long.toString(selection).equals(exchange.getRequestURI().getQuery())) {
                    respond(exchange, 409, "text/plain", "Datei wurde gewechselt; bitte neu laden.");
                    return;
                }
                Files.writeString(source, new String(body, StandardCharsets.UTF_8));
            }
            respond(exchange, "text/plain", "OK");
        } catch (IOException ex) {
            respond(exchange, 500, "text/plain", ex.toString());
        }
    }

    /** A local explorer restricted to two explicitly chosen directory trees. */
    private static Path resolveFile(String request) throws IOException {
        String[] parts = request.split(":", 2);
        Path root = switch (parts[0]) {
            case "project" -> projectDirectory;
            case "initial" -> initialDirectory;
            default -> throw new IOException("Unbekanntes Verzeichnis");
        };
        Path result = root.resolve(parts.length == 2 ? parts[1] : "").normalize().toRealPath();
        if (!result.startsWith(root)) throw new IOException("Pfad außerhalb des Arbeitsbereichs");
        return result;
    }

    private static void listFiles(HttpExchange exchange) throws IOException {
        try {
            String request = exchange.getRequestURI().getQuery();
            Path directory = resolveFile(request == null ? "project:" : request);
            List<String> entries = new ArrayList<>();
            try (var files = Files.list(directory)) {
                for (Path file : files.sorted(Comparator.comparing(path -> path.getFileName().toString(),
                        String.CASE_INSENSITIVE_ORDER)).toList()) {
                    if (Files.isSymbolicLink(file) || Files.isHidden(file)) continue;
                    boolean folder = Files.isDirectory(file);
                    String name = file.getFileName().toString();
                    if (folder && (name.equals("node_modules") || name.equals("vendor"))) continue;
                    if (!folder && (!Files.isRegularFile(file) || !name.endsWith(".java"))) continue;
                    entries.add("{\"name\":" + json(name) + ",\"directory\":" + folder + "}");
                }
            }
            respond(exchange, "application/json", "[" + String.join(",", entries) + "]");
        } catch (Exception ex) {
            respond(exchange, 400, "text/plain", ex.toString());
        }
    }

    private static void openFile(HttpExchange exchange) throws IOException {
        if (!binaryPost(exchange)) return;
        try {
            Path target = resolveFile(new String(exchange.getRequestBody().readNBytes(8192), StandardCharsets.UTF_8));
            if (!Files.isRegularFile(target) || !target.getFileName().toString().endsWith(".java")) {
                throw new IOException("Keine Java-Quelldatei");
            }
            String code = Files.readString(target, StandardCharsets.UTF_8);
            synchronized (sourceLock) {
                source = target;
                selection++;
                publish(selection, 0, target, code, new Recorder.Run(List.of(), "Aufzeichnung läuft …", ""));
            }
            respond(exchange, "text/plain", "OK");
        } catch (Exception ex) {
            respond(exchange, 400, "text/plain", ex.toString());
        }
    }

    /** Compare contents and selection; discard recordings from a previous file. */
    private static void watchSource() throws InterruptedException {
        String previous = null;
        long previousSelection = -1;
        long version = 0;
        while (true) {
            Path target;
            long chosen;
            synchronized (sourceLock) {
                target = source;
                chosen = selection;
            }
            try {
                String code = Files.readString(target, StandardCharsets.UTF_8);
                if (chosen != previousSelection || !Objects.equals(previous, code)) {
                    previous = code;
                    previousSelection = chosen;
                    version++;
                    synchronized (sourceLock) {
                        if (chosen == selection) publish(chosen, version, target, code,
                                new Recorder.Run(List.of(), "Aufzeichnung läuft …", ""));
                    }
                    Recorder.Run run = Recorder.record(code, target);
                    synchronized (sourceLock) {
                        if (chosen == selection) publish(chosen, version, target, code, run);
                    }
                }
            } catch (Exception ex) {
                previous = null;
                synchronized (sourceLock) {
                    if (chosen == selection) publish(chosen, ++version, target, "",
                            new Recorder.Run(List.of(), "Dateifehler: " + ex, ""));
                }
            }
            Thread.sleep(350);
        }
    }

    private static void respond(HttpExchange exchange, String type, String body) throws IOException {
        respond(exchange, 200, type, body);
    }

    private static void respond(HttpExchange exchange, int status, String type, String body)
            throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", type + "; charset=utf-8");
        exchange.getResponseHeaders().set("Cache-Control", "no-store");
        exchange.sendResponseHeaders(status, bytes.length);
        try (var out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }

    private static void publish(long chosen, long version, Path target, String code, Recorder.Run run) {
        publication = "{\"revision\":" + (++publishedRevision)
                + ",\"selection\":" + chosen
                + ",\"run\":" + version
                + ",\"name\":" + json(target.getFileName().toString())
                + ",\"source\":" + json(code)
                + ",\"status\":" + json(run.status())
                + ",\"output\":" + json(run.output())
                + ",\"frames\":[" + String.join(",", run.frames().stream().map(Recorder::frameJson).toList())
                + "]}";
    }

    /** Quote an arbitrary string as a JSON string (or JSON null). */
    static String json(String value) {
        if (value == null) return "null";
        StringBuilder result = new StringBuilder("\"");
        for (char c : value.toCharArray()) {
            switch (c) {
                case '"' -> result.append("\\\"");
                case '\\' -> result.append("\\\\");
                case '\n' -> result.append("\\n");
                case '\r' -> result.append("\\r");
                case '\t' -> result.append("\\t");
                default -> {
                    if (c < 32) result.append(String.format("\\u%04x", (int) c));
                    else result.append(c);
                }
            }
        }
        return result.append('"').toString();
    }
}
