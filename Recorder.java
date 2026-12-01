import com.sun.jdi.*;
import com.sun.jdi.connect.*;
import com.sun.jdi.event.*;
import com.sun.jdi.request.*;

import javax.tools.JavaCompiler;
import javax.tools.ToolProvider;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

/** Compile and execute one experiment in a separate JVM, recording JDI snapshots. */
class Recorder {
    static final int MAX_STEPS = 1500;
    static final int MAX_OBJECTS = 200;
    static final int MAX_ARRAY = 200;
    static final long TIMEOUT_MS = 15_000;

    // Values are copied from the debuggee; no live JDI handles escape a snapshot.
    record Val(String ref, String text) {}
    record Entry(String name, Val value, String declaredType) {
        Entry(String name, Val value) {
            this(name, value, null);
        }
    }
    record Obj(String id, String type, boolean array, int length, List<Entry> fields) {}
    record Rule(String target, String command, String anchor) {}
    record Frame(int line, String note, List<Entry> roots, List<Obj> objects,
                 boolean truncated, List<Rule> rules) {}
    record Run(List<Frame> frames, String status, String output) {}

    private static String q(String value) {
        return ObjectBrowser.json(value);
    }

    private static String val(Val value) {
        return "{\"ref\":" + q(value.ref) + ",\"text\":" + q(value.text) + "}";
    }

    private static String entries(List<Entry> entries) {
        return "[" + String.join(",", entries.stream().map(entry ->
                "{\"name\":" + q(entry.name) + ",\"value\":" + val(entry.value)
                        + ",\"declaredType\":" + q(entry.declaredType) + "}").toList()) + "]";
    }

    static String frameJson(Frame frame) {
        String objects = String.join(",", frame.objects.stream().map(object ->
                "{\"id\":" + q(object.id)
                        + ",\"type\":" + q(object.type)
                        + ",\"array\":" + object.array
                        + ",\"length\":" + object.length
                        + ",\"fields\":" + entries(object.fields) + "}").toList());
        String rules = String.join(",", frame.rules.stream().map(rule ->
                "{\"target\":" + q(rule.target)
                        + ",\"command\":" + q(rule.command)
                        + ",\"anchor\":" + q(rule.anchor) + "}").toList());
        return "{\"line\":" + frame.line
                + ",\"note\":" + q(frame.note)
                + ",\"truncated\":" + frame.truncated
                + ",\"roots\":" + entries(frame.roots)
                + ",\"objects\":[" + objects + "]"
                + ",\"rules\":[" + rules + "]}";
    }

    private static String id(ObjectReference reference) {
        return Long.toString(reference.uniqueID());
    }

    /** Resolve a path like a.next or a.links[0] without invoking debuggee methods. */
    private static Value resolve(StackFrame frame, String expression) throws Exception {
        var root = Pattern.compile("^[A-Za-z_$][\\w$]*").matcher(expression);
        if (!root.find()) return null;
        LocalVariable local = frame.visibleVariableByName(root.group());
        Value value = local == null ? null : frame.getValue(local);
        int end = root.end();
        var parts = Pattern.compile("\\.([A-Za-z_$][\\w$]*)|\\[(\\d+)\\]").matcher(expression);
        parts.region(end, expression.length());
        while (parts.find()) {
            if (parts.start() != end) return null;
            end = parts.end();
            if (parts.group(1) != null && value instanceof ObjectReference reference) {
                Field field = reference.referenceType().fieldByName(parts.group(1));
                value = field == null ? null : reference.getValue(field);
            } else if (parts.group(2) != null && value instanceof ArrayReference array) {
                int index = Integer.parseInt(parts.group(2));
                value = index < array.length() ? array.getValue(index) : null;
            } else {
                return null;
            }
        }
        return end == expression.length() ? value : null;
    }

    /** Bind layout commands to the object identities present in this stack frame. */
    private static void apply(String text, StackFrame frame, List<Rule> rules) {
        try {
            text = text.trim();
            boolean edge = text.startsWith("edge ");
            if (edge) text = text.substring(5);
            String[] parts = text.split("\\s+", 2);
            if (parts.length < 2) throw new IllegalArgumentException("Ziel und Anweisung erwartet");
            String target = parts[0];
            String command = parts[1];
            if (edge) {
                applyEdge(target, command, frame, rules);
                return;
            }

            var relative = Pattern.compile("^([^ ]+) of ([^ ]+)(.*)$").matcher(command);
            String anchor = null;
            if (relative.matches()) {
                Value value = resolve(frame, relative.group(2));
                if (!(value instanceof ObjectReference reference)) {
                    throw new IllegalArgumentException("Bezug nicht gefunden: " + relative.group(2));
                }
                anchor = id(reference);
                command = relative.group(1) + relative.group(3);
            }
            if (target.endsWith("[*]")) {
                Value value = resolve(frame, target.substring(0, target.length() - 3));
                if (!(value instanceof ArrayReference array)) {
                    throw new IllegalArgumentException("Array nicht gefunden: " + target);
                }
                // A shared object appears once even if multiple array cells refer to it.
                Set<String> ids = new LinkedHashSet<>();
                for (Value element : array.getValues(0, Math.min(array.length(), MAX_ARRAY))) {
                    if (element instanceof ObjectReference reference) ids.add(id(reference));
                }
                int index = 0;
                for (String key : ids) {
                    rules.add(new Rule(key, command + " group=" + id(array)
                            + " groupIndex=" + index++ + " groupCount=" + ids.size(), anchor));
                }
                return;
            }
            Value value = resolve(frame, target);
            if (value instanceof ObjectReference reference) {
                rules.add(new Rule(id(reference), command, anchor));
            } else if (Character.isUpperCase(target.charAt(0))) {
                rules.add(new Rule("type:" + target, command, anchor));
            } else {
                throw new IllegalArgumentException("Objekt nicht gefunden: " + target);
            }
        } catch (Exception ex) {
            rules.add(new Rule("warning", text + ": " + ex.getMessage(), null));
        }
    }

    private static void applyEdge(String target, String command, StackFrame frame, List<Rule> rules)
            throws Exception {
        int index = target.endsWith("]") ? target.lastIndexOf('[') : target.lastIndexOf('.');
        if (index < 1) throw new IllegalArgumentException("Feld oder Arrayelement erwartet");
        String field = target.substring(index + (target.charAt(index) == '.' ? 1 : 0));
        Value owner = resolve(frame, target.substring(0, index));
        if (owner instanceof ObjectReference reference) {
            rules.add(new Rule("edge:" + id(reference) + ":" + field, command, null));
        } else if (Character.isUpperCase(target.charAt(0))) {
            rules.add(new Rule("type:" + target, command, null));
        } else {
            throw new IllegalArgumentException("Referenz nicht gefunden: " + target);
        }
    }

    /** A traversal of the reachable objects at one suspended program location. */
    private static class Capture {
        private final Map<String, Obj> objects = new LinkedHashMap<>();
        private final Set<String> seen = new HashSet<>();
        private final List<Rule> rules;
        private boolean truncated;

        Capture(List<Rule> rules) {
            this.rules = List.copyOf(rules);
        }

        Val visit(Value value) {
            if (value == null) return new Val(null, "null");
            if (value instanceof StringReference string) return new Val(null, "\"" + string.value() + "\"");
            if (!(value instanceof ObjectReference reference)) return new Val(null, value.toString());
            String key = id(reference);
            // Register before recursion: shared references and cycles must not duplicate objects.
            if (!seen.add(key)) return new Val(key, null);
            if (seen.size() > MAX_OBJECTS) {
                truncated = true;
                return new Val(key, "…");
            }
            List<Entry> fields = new ArrayList<>();
            String type = reference.referenceType().name();
            int length = 0;
            if (reference instanceof ArrayReference array) {
                length = array.length();
                if (length > MAX_ARRAY) truncated = true;
                int index = 0;
                for (Value element : array.getValues(0, Math.min(length, MAX_ARRAY))) {
                    fields.add(new Entry("[" + index++ + "]", visit(element)));
                }
            } else if (!type.startsWith("java.") && !type.startsWith("jdk.") && !type.startsWith("sun.")) {
                // allFields includes inherited fields. Static and compiler-generated fields
                // are intentionally not part of this instance diagram.
                List<Field> instanceFields = reference.referenceType().allFields().stream()
                        .filter(field -> !field.isStatic() && !field.isSynthetic()).toList();
                for (Field field : instanceFields) {
                    long count = instanceFields.stream().filter(other -> other.name().equals(field.name())).count();
                    String name = field.name();
                    if (count > 1) {
                        String owner = field.declaringType().name();
                        name = owner.substring(Math.max(owner.lastIndexOf('.'), owner.lastIndexOf('$')) + 1)
                                + "." + name;
                    }
                    fields.add(new Entry(name, visit(reference.getValue(field))));
                }
            }
            objects.put(key, new Obj(key, type, reference instanceof ArrayReference, length,
                    List.copyOf(fields)));
            return new Val(key, null);
        }

        Frame snapshot(ThreadReference thread, int line, String note) throws Exception {
            return snapshot(thread.frame(0), line, note);
        }

        Frame snapshot(StackFrame frame, int line, String note) throws Exception {
            List<Entry> roots = new ArrayList<>();
            for (LocalVariable variable : frame.visibleVariables()) {
                roots.add(new Entry(variable.name(), visit(frame.getValue(variable)), variable.typeName()));
            }
            return new Frame(line, note, List.copyOf(roots), List.copyOf(objects.values()), truncated, rules);
        }
    }

    private static final Pattern COMMENT = Pattern.compile(
            "\"(?:\\\\.|[^\"\\\\])*\"|'(?:\\\\.|[^'\\\\])*'|//.*$");

    /** Inline comments are interpreted after their source line has executed. */
    private static void after(List<String> lines, int line, StackFrame frame, List<Rule> rules) {
        if (line < 1 || line > lines.size()) return;
        String text = lines.get(line - 1);
        var matcher = COMMENT.matcher(text);
        while (matcher.find()) {
            if (matcher.group().startsWith("//")) {
                if (matcher.start() > 0 && !text.substring(0, matcher.start()).isBlank()
                        && matcher.group().startsWith("// @viz ")) {
                    apply(matcher.group().substring(8), frame, rules);
                }
                break;
            }
        }
    }

    /** Standalone comments immediately preceding an executable line. */
    private static void before(List<String> lines, int line, StackFrame frame, List<Rule> rules) {
        if (line < 1 || line > lines.size()) return;
        List<String> commands = new ArrayList<>();
        for (int i = line - 2; i >= 0; i--) {
            String text = lines.get(i).strip();
            if (text.isBlank()) continue;
            if (!text.startsWith("//")) break;
            if (text.startsWith("// @viz ")) commands.add(text.substring(8));
        }
        Collections.reverse(commands);
        for (String command : commands) {
            // Class-level defaults are processed by the display model instead.
            if (!command.matches("^[A-Z][\\w$]*(?:\\.[\\w$]+)?\\s+.*")
                    && !command.matches("^(?:fields|color|shape|layout|direction|arrays|label)=.*")) {
                apply(command, frame, rules);
            }
        }
    }

    static Run record(String code, Path source) {
        List<Frame> frames = new ArrayList<>();
        List<Rule> rules = new ArrayList<>();
        String status = "Aufzeichnung vollständig";
        Path temporary = null;
        VirtualMachine vm = null;
        Process process = null;
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        try {
            temporary = Files.createTempDirectory("java-visualizer-");
            Path input = temporary.resolve(source.getFileName());
            Files.writeString(input, code, StandardCharsets.UTF_8);
            Path classes = Files.createDirectory(temporary.resolve("classes"));
            boolean preview = Runtime.version().feature() < 25;
            int result = compile(input, classes, preview, output);
            if (result != 0) {
                return new Run(frames, "Compilerfehler", output.toString(StandardCharsets.UTF_8));
            }
            String mainClass = findMain(classes, source.getFileName().toString().replaceFirst("\\.java$", ""));
            vm = launch(classes, mainClass, preview);
            process = vm.process();
            drain(process.getInputStream(), output);
            drain(process.getErrorStream(), output);
            status = recordEvents(vm, mainClass, code.lines().toList(), frames, rules);
        } catch (VMDisconnectedException ex) {
            if (frames.isEmpty()) status = "Ziel-JVM beendet";
        } catch (Exception ex) {
            status = "Aufzeichnungsfehler: " + ex;
        } finally {
            cleanup(vm, process, temporary, status);
        }
        // Some VMs leave the last frame outside the local-variable scope.
        while (frames.size() > 1 && frames.getLast().roots().isEmpty()
                && frames.stream().anyMatch(frame -> !frame.roots().isEmpty())) {
            frames.removeLast();
        }
        return new Run(List.copyOf(frames), status, output.toString(StandardCharsets.UTF_8));
    }

    private static int compile(Path input, Path classes, boolean preview, ByteArrayOutputStream output) {
        JavaCompiler compiler = ToolProvider.getSystemJavaCompiler();
        if (compiler == null) throw new IllegalStateException("Ein vollständiges JDK wird benötigt.");
        List<String> arguments = new ArrayList<>(List.of("-proc:none", "-g", "-encoding", "UTF-8",
                "-d", classes.toString()));
        if (preview) {
            arguments.addAll(List.of("--enable-preview", "--release", Integer.toString(Runtime.version().feature())));
        }
        arguments.add(input.toString());
        return compiler.run(null, output, output, arguments.toArray(String[]::new));
    }

    private static VirtualMachine launch(Path classes, String mainClass, boolean preview) throws Exception {
        LaunchingConnector connector = Bootstrap.virtualMachineManager().defaultConnector();
        Map<String, Connector.Argument> arguments = connector.defaultArguments();
        arguments.get("main").setValue(mainClass);
        arguments.get("options").setValue((preview ? "--enable-preview " : "")
                + "-ea -Dfile.encoding=UTF-8 -Dstdout.encoding=UTF-8 -Dstderr.encoding=UTF-8"
                + " -cp \"" + classes + "\"");
        arguments.get("suspend").setValue("true");
        return connector.launch(arguments);
    }

    private static void setupMainRequests(EventRequestManager manager, ThreadReference mainThread,
                                          String mainClass) {
        StepRequest step = manager.createStepRequest(mainThread, StepRequest.STEP_LINE, StepRequest.STEP_OVER);
        step.setSuspendPolicy(EventRequest.SUSPEND_ALL);
        step.enable();
        for (String type : List.of("java.io.PrintStream", "java.lang.IO")) {
            MethodEntryRequest print = manager.createMethodEntryRequest();
            print.addClassFilter(type);
            print.addThreadFilter(mainThread);
            print.setSuspendPolicy(EventRequest.SUSPEND_ALL);
            print.enable();
        }
        // Preserve the last state before main returns, even if return shares a line.
        MethodExitRequest exit = manager.createMethodExitRequest();
        exit.addThreadFilter(mainThread);
        exit.addClassFilter(mainClass);
        exit.setSuspendPolicy(EventRequest.SUSPEND_ALL);
        exit.enable();
        ExceptionRequest exception = manager.createExceptionRequest(null, false, true);
        exception.addThreadFilter(mainThread);
        exception.setSuspendPolicy(EventRequest.SUSPEND_ALL);
        exception.enable();
    }

    private static String recordEvents(VirtualMachine vm, String mainClass, List<String> lines,
                                       List<Frame> frames, List<Rule> rules) throws Exception {
        EventRequestManager manager = vm.eventRequestManager();
        ClassPrepareRequest prepare = manager.createClassPrepareRequest();
        prepare.addClassFilter(mainClass);
        prepare.setSuspendPolicy(EventRequest.SUSPEND_ALL);
        prepare.enable();
        long deadline = System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(TIMEOUT_MS);
        boolean done = false;
        ThreadReference mainThread = null;
        int lastLine = -1;
        String status = "Aufzeichnung vollständig";
        while (!done) {
            if (System.nanoTime() > deadline) return "Zeitlimit erreicht";
            EventSet events = vm.eventQueue().remove(200);
            if (events == null) continue;
            for (Event event : events) {
                if (event instanceof ClassPrepareEvent e) {
                    for (Method method : e.referenceType().methodsByName("main")) {
                        if (isMain(method)) {
                            BreakpointRequest breakpoint = manager.createBreakpointRequest(method.location());
                            breakpoint.setSuspendPolicy(EventRequest.SUSPEND_ALL);
                            breakpoint.enable();
                        }
                    }
                } else if (event instanceof BreakpointEvent e && mainThread == null) {
                    mainThread = e.thread();
                    lastLine = e.location().lineNumber();
                    before(lines, lastLine, mainThread.frame(0), rules);
                    frames.add(new Capture(rules).snapshot(mainThread, lastLine, "Vor Ausführung dieser Zeile"));
                    setupMainRequests(manager, mainThread, mainClass);
                } else if (event instanceof MethodEntryEvent e) {
                    recordLayoutOutput(vm, e, mainClass, frames, rules);
                } else if (event instanceof StepEvent e && e.location().method().name().equals("main")
                        && e.location().declaringType().name().equals(mainClass)) {
                    int previous = lastLine;
                    lastLine = e.location().lineNumber();
                    after(lines, previous, e.thread().frame(0), rules);
                    before(lines, lastLine, e.thread().frame(0), rules);
                    frames.add(new Capture(rules).snapshot(e.thread(), lastLine, "Vor Ausführung dieser Zeile"));
                } else if (event instanceof MethodExitEvent e && isMain(e.method())) {
                    after(lines, lastLine, e.thread().frame(0), rules);
                    Frame end = new Capture(rules).snapshot(e.thread(), lastLine, "Ende von main()");
                    if (!end.roots().isEmpty() || frames.isEmpty()) frames.add(end);
                    done = true;
                    events.resume();
                } else if (event instanceof ExceptionEvent e) {
                    status = "Unbehandelte Exception: " + e.exception().referenceType().name();
                    done = true;
                } else if (event instanceof VMDeathEvent || event instanceof VMDisconnectEvent) {
                    done = true;
                }
            }
            if (frames.size() >= MAX_STEPS) return "Schrittlimit erreicht";
            if (!done) events.resume();
        }
        return frames.isEmpty() && status.equals("Aufzeichnung vollständig")
                ? "Keine main-Aufzeichnung verfügbar" : status;
    }

    /** Observe the println argument and resolve paths in the suspended caller. */
    private static void recordLayoutOutput(VirtualMachine vm, MethodEntryEvent event, String mainClass,
                                           List<Frame> frames, List<Rule> rules) throws Exception {
        Method method = event.method();
        String type = method.declaringType().name();
        if (!method.name().equals("println")
                || !(method.signature().equals("(Ljava/lang/String;)V") || type.equals("java.lang.IO"))) return;
        ThreadReference thread = event.thread();
        if (type.equals("java.io.PrintStream")) {
            List<ReferenceType> system = vm.classesByName("java.lang.System");
            if (system.isEmpty() || !Objects.equals(system.getFirst().getValue(system.getFirst().fieldByName("out")),
                    thread.frame(0).thisObject())) return;
            // IO.println may delegate to PrintStream.println: do not record the command twice.
            for (int i = 1; i < thread.frameCount(); i++) {
                if (thread.frame(i).location().declaringType().name().equals("java.lang.IO")) return;
            }
        }
        List<Value> values = thread.frame(0).getArgumentValues();
        if (values.isEmpty() || !(values.getFirst() instanceof StringReference string)
                || !string.value().startsWith("@viz ")) return;
        String command = string.value().substring(5);
        for (int i = 1; i < thread.frameCount(); i++) {
            StackFrame caller = thread.frame(i);
            if (caller.location().declaringType().name().equals(mainClass)) {
                apply(command, caller, rules);
                frames.add(new Capture(rules).snapshot(caller, caller.location().lineNumber(), "@viz " + command));
                break;
            }
        }
    }

    private static void cleanup(VirtualMachine vm, Process process, Path temporary, String status) {
        if (process != null && status.equals("Aufzeichnung vollständig")) {
            try {
                process.waitFor(350, TimeUnit.MILLISECONDS);
            } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
            }
        }
        if (vm != null) {
            try {
                vm.exit(0);
            } catch (Exception ignored) {
                // The VM may already have disconnected normally.
            }
        }
        if (process != null) {
            process.destroyForcibly();
            try {
                process.waitFor(1, TimeUnit.SECONDS);
            } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
            }
        }
        if (temporary != null) {
            try (var files = Files.walk(temporary)) {
                for (Path path : files.sorted(Comparator.reverseOrder()).toList()) Files.deleteIfExists(path);
            } catch (IOException ignored) {
                // Best-effort cleanup of temporary compilation output.
            }
        }
    }

    private static boolean isMain(Method method) {
        return method.name().equals("main")
                && (method.signature().equals("()V") || method.signature().equals("([Ljava/lang/String;)V"));
    }

    private static String findMain(Path classes, String preferred) throws Exception {
        // javap reads class metadata without loading or initializing the user's classes.
        String executable = System.getProperty("os.name").startsWith("Windows") ? "javap.exe" : "javap";
        Path javap = Path.of(System.getProperty("java.home"), "bin", executable);
        List<String> candidates = new ArrayList<>();
        Pattern main = Pattern.compile("(?m)^\\s*(?:(?:public|protected|private|static|final|synchronized|strictfp)\\s+)*"
                + "void main\\((?:java\\.lang\\.String(?:\\[\\]|\\.\\.\\.))?\\);");
        try (var paths = Files.walk(classes)) {
            for (Path path : paths.filter(p -> p.toString().endsWith(".class")).toList()) {
                String name = classes.relativize(path).toString().replace(File.separatorChar, '.')
                        .replaceFirst("\\.class$", "");
                Process process = new ProcessBuilder(javap.toString(), "-p", "-classpath", classes.toString(), name)
                        .redirectErrorStream(true).start();
                String text = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
                process.waitFor();
                if (main.matcher(text).find()) candidates.add(name);
            }
        }
        for (String name : candidates) {
            if (name.equals(preferred) || name.endsWith("." + preferred)) return name;
        }
        if (candidates.size() == 1) return candidates.getFirst();
        throw new IOException("Keine eindeutige main-Klasse: " + candidates);
    }

    private static void drain(InputStream input, ByteArrayOutputStream output) {
        Thread thread = new Thread(() -> {
            try (input) {
                byte[] buffer = new byte[4096];
                int count;
                while ((count = input.read(buffer)) != -1) {
                    synchronized (output) {
                        if (output.size() < 65_536) {
                            output.write(buffer, 0, Math.min(count, 65_536 - output.size()));
                        }
                    }
                }
            } catch (IOException ignored) {
                // A terminated debuggee closes its output streams.
            }
        });
        thread.setDaemon(true);
        thread.start();
    }
}
