import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.TimeUnit;

/** Native Graphviz adapter. The browser also supports an optional Viz.js backend. */
class Graphviz {
    static String render(byte[] dot, boolean fixed) throws Exception {
        return run(dot, fixed, "svg");
    }

    /** Actual node dimensions and initial positions, in Graphviz points. */
    static String measure(byte[] dot) throws Exception {
        String plain = run(dot, false, "plain");
        List<String> nodes = new ArrayList<>();
        for (String line : plain.lines().toList()) {
            if (!line.startsWith("node ")) continue;
            // Generated names contain only o, digits, v; numeric columns precede labels.
            String[] parts = line.split("\\s+", 7);
            if (parts.length < 6) continue;
            String id = parts[1].replace("\"", "");
            nodes.add(ObjectBrowser.json(id) + ":{\"x\":" + (72 * Double.parseDouble(parts[2]))
                    + ",\"y\":" + (72 * Double.parseDouble(parts[3]))
                    + ",\"w\":" + (72 * Double.parseDouble(parts[4]))
                    + ",\"h\":" + (72 * Double.parseDouble(parts[5])) + "}");
        }
        return "{" + String.join(",", nodes) + "}";
    }

    private static String executable(String name) {
        boolean windows = System.getProperty("os.name").startsWith("Windows");
        String filename = name + (windows ? ".exe" : "");
        String directory = System.getenv("OBJECTBROWSER_GRAPHVIZ_DIR");
        return directory == null || directory.isBlank()
                ? filename : Path.of(directory, filename).toString();
    }

    private static String run(byte[] dot, boolean fixed, String format) throws Exception {
        Path directory = Files.createTempDirectory("objectbrowser-dot-");
        try {
            Path in = directory.resolve("graph.dot");
            Path out = directory.resolve("graph.out");
            Path err = directory.resolve("error.txt");
            Files.write(in, dot);
            List<String> args = new ArrayList<>();
            args.add(executable(fixed ? "neato" : "dot"));
            if (fixed) args.add("-n2");
            args.addAll(List.of("-T" + format, in.toString(), "-o", out.toString()));
            Process process;
            try {
                process = new ProcessBuilder(args).redirectError(err.toFile()).start();
            } catch (IOException ex) {
                throw new IOException("Graphviz nicht startbar. dot/neato in PATH aufnehmen, "
                        + "OBJECTBROWSER_GRAPHVIZ_DIR setzen oder Viz.js installieren (README.md).", ex);
            }
            if (!process.waitFor(5, TimeUnit.SECONDS)) {
                process.destroyForcibly();
                process.waitFor(1, TimeUnit.SECONDS);
                throw new IOException("Graphviz-Zeitlimit erreicht");
            }
            if (process.exitValue() != 0) throw new IOException(Files.readString(err));
            return Files.readString(out, StandardCharsets.UTF_8);
        } finally {
            try (var files = Files.walk(directory)) {
                for (Path path : files.sorted(Comparator.reverseOrder()).toList()) {
                    Files.deleteIfExists(path);
                }
            }
        }
    }
}
