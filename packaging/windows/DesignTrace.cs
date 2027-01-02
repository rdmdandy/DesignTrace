// DesignTrace for Windows: a small icon near the clock.
//
// It starts the DesignTrace engine (cli/designtrace.js, run by the node.exe in
// this folder) and gives it an icon with a menu: open the screen, turn
// recording off and on, check now, start when I log in, quit. The Mac app (packaging/mac/main.swift) does the same.
//
// Quit stops everything. If this program goes away for any reason, the engine
// stops too, because it watches the input we hold open. Nothing here talks to
// the internet; only the engine does, and only to Figma.
//
// Built by build.ps1 with the C# compiler that is part of Windows (C# 5).

using System;
using System.Collections;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;

static class Program
{
    [STAThread]
    static int Main(string[] args)
    {
        bool hidden = Array.IndexOf(args, "--hidden") >= 0;                       // started at login: no screen, no message
        int at = Array.IndexOf(args, "--check");                                  // automated check: write what happened to this file
        string report = at >= 0 && at + 1 < args.Length ? args[at + 1] : null;

        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);

        bool first;
        string name = "Local\\DesignTrace" + (report == null ? "" : "Check");
        using (var mutex = new Mutex(true, name, out first))
        using (var show = new EventWaitHandle(false, EventResetMode.AutoReset, name + "Show"))
        {
            if (!first) { if (!hidden) show.Set(); return 0; }                    // already running: that copy opens its screen
            using (var app = new TrayApp(report))
            {
                if (!app.Start(hidden)) return 1;
                ThreadPool.RegisterWaitForSingleObject(show, delegate { app.OnMainThread(app.ShowScreen); }, null, -1, false);
                Application.Run();
                return 0;
            }
        }
    }
}

sealed class TrayApp : IDisposable
{
    readonly string root = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
    readonly string logFile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "DesignTrace", "DesignTrace.log");
    readonly string key = Guid.NewGuid().ToString("N") + Guid.NewGuid().ToString("N").Substring(0, 8);
    readonly string port = Environment.GetEnvironmentVariable("DESIGNTRACE_PORT") ?? "47615";   // another port only for testing
    readonly string report;
    readonly NotifyIcon tray = new NotifyIcon();
    readonly ContextMenuStrip menu = new ContextMenuStrip();
    readonly System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer();
    readonly Icon iconOn = LoadIcon("icon"), iconOff = LoadIcon("off");
    SynchronizationContext main;
    Process engine;
    Dictionary<string, object> state = new Dictionary<string, object>();
    bool asking, stopping, told;

    public TrayApp(string reportFile) { report = reportFile; }

    string Base { get { return "http://127.0.0.1:" + port; } }

    public void OnMainThread(Action what) { main.Post(delegate { what(); }, null); }

    public bool Start(bool hidden)
    {
        SynchronizationContext.SetSynchronizationContext(main = new WindowsFormsSynchronizationContext());

        string script = Path.Combine(root, "cli", "designtrace.js"), node = Path.Combine(root, "node.exe");
        if (!File.Exists(script) || !File.Exists(node))
        {
            return Fail("Some files are missing next to DesignTrace.exe.\n\nIf you opened it from inside the zip, first right-click the zip, choose Extract All, and open DesignTrace.exe in the new folder.");
        }
        Directory.CreateDirectory(Path.GetDirectoryName(logFile));

        var start = new ProcessStartInfo(node, "\"" + script + "\"");
        start.WorkingDirectory = root;
        start.UseShellExecute = false;
        start.CreateNoWindow = true;
        start.RedirectStandardInput = true;                                       // the engine watches this: when we go away, it stops
        start.EnvironmentVariables["DESIGNTRACE_KEY"] = key;
        start.EnvironmentVariables["DESIGNTRACE_PORT"] = port;
        start.EnvironmentVariables["DESIGNTRACE_HELD"] = "1";
        start.EnvironmentVariables["DESIGNTRACE_LOG"] = logFile;
        start.EnvironmentVariables["DESIGNTRACE_APP_PATH"] = Application.ExecutablePath;
        try { engine = Process.Start(start); }
        catch (Win32Exception e) { return Fail("DesignTrace could not start its engine: " + e.Message); }

        bool alive = false;
        for (int i = 0; i < 100 && !alive && !engine.HasExited; i++)
        {
            var reply = Ask("/api/state?peek=1", null, 2000);                     // our key: another program on this port cannot answer it
            if (reply != null && reply.ContainsKey("files")) { state = reply; alive = true; }
            else Thread.Sleep(200);
        }
        if (!alive)
        {
            StopEngine();
            return Fail("DesignTrace could not start. It may already be running in another window.\n\nDetails: " + logFile);
        }

        tray.ContextMenuStrip = menu;
        tray.MouseClick += delegate(object s, MouseEventArgs e) { if (e.Button == MouseButtons.Left) ShowScreen(); };
        tray.BalloonTipClicked += delegate { ShowScreen(); };
        menu.Opening += delegate(object s, CancelEventArgs e) { BuildMenu(); e.Cancel = false; };
        ShowState();
        BuildMenu();
        tray.Visible = true;
        timer.Interval = 3000;
        timer.Tick += delegate { Refresh(); };
        timer.Start();

        if (report != null) ThreadPool.QueueUserWorkItem(delegate { Check(); });
        else if (!hidden)
        {
            ShowScreen();
            tray.ShowBalloonTip(6000, "DesignTrace is running", "Its icon is here, near the clock. Click it to open DesignTrace; right-click for the menu and Quit.", ToolTipIcon.Info);
        }
        return true;
    }

    bool Fail(string text)
    {
        if (report != null) File.AppendAllText(report, "FAILED: " + text + "\r\n");
        else MessageBox.Show(text, "DesignTrace");
        return false;
    }

    // ---- the engine ----

    /// Asks the engine something. Null when it does not answer.
    Dictionary<string, object> Ask(string path, object body, int timeout)
    {
        try
        {
            var request = (HttpWebRequest)WebRequest.Create(Base + path + (path.Contains("?") ? "&" : "?") + "k=" + key);
            request.Proxy = null;                                                 // this computer only: never through a proxy
            request.Timeout = request.ReadWriteTimeout = timeout;
            if (body != null)
            {
                byte[] bytes = Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(body));
                request.Method = "POST";
                request.ContentType = "application/json";
                using (var to = request.GetRequestStream()) to.Write(bytes, 0, bytes.Length);
            }
            using (var response = request.GetResponse())
            using (var reader = new StreamReader(response.GetResponseStream(), Encoding.UTF8))
            {
                var json = new JavaScriptSerializer();
                json.MaxJsonLength = 20000000;
                return json.Deserialize<Dictionary<string, object>>(reader.ReadToEnd());
            }
        }
        catch (WebException) { return null; }
        catch (IOException) { return null; }
        catch (ArgumentException) { return null; }
        catch (InvalidOperationException) { return null; }
    }

    /// Every few seconds: is it on, which files are there. Asked in the background so the menu never freezes.
    void Refresh()
    {
        if (stopping) return;
        if (engine.HasExited)
        {
            bool crashed = engine.ExitCode != 0;                                  // 0: Quit was pressed on the screen
            Quit();
            if (crashed) Fail("DesignTrace stopped unexpectedly. Open it again to continue; nothing is lost.\n\nDetails: " + logFile);
            return;
        }
        if (asking) return;
        asking = true;
        ThreadPool.QueueUserWorkItem(delegate
        {
            var fresh = Ask("/api/state?peek=1", null, 4000);
            OnMainThread(delegate { asking = false; if (fresh != null && !stopping) { state = fresh; ShowState(); } });
        });
    }

    void Tell(string path, object body)
    {
        ThreadPool.QueueUserWorkItem(delegate
        {
            var reply = Ask(path, body, 120000);
            OnMainThread(delegate
            {
                object error;
                if (reply != null && reply.TryGetValue("error", out error) && error != null && !stopping) MessageBox.Show(Convert.ToString(error), "DesignTrace");
                Refresh();
            });
        });
    }

    void StopEngine()
    {
        if (engine == null) return;
        try { engine.StandardInput.Close(); } catch (IOException) { } catch (InvalidOperationException) { }
        try { if (!engine.WaitForExit(2000)) engine.Kill(); } catch (InvalidOperationException) { } catch (Win32Exception) { }
    }

    void Quit()
    {
        if (stopping) return;
        stopping = true;
        timer.Stop();
        tray.Visible = false;
        StopEngine();
        Application.ExitThread();
    }

    public void ShowScreen() { if (!stopping) Open(Base + "/?k=" + key); }

    static void Open(string url)
    {
        try { Process.Start(url); }
        catch (Win32Exception e) { MessageBox.Show("Your browser could not be opened: " + e.Message, "DesignTrace"); }
    }

    // ---- the icon and its menu ----

    bool Is(string name) { object v; return state.TryGetValue(name, out v) && v is bool && (bool)v; }

    List<Dictionary<string, object>> Files()
    {
        var files = new List<Dictionary<string, object>>();
        object v;
        if (state.TryGetValue("files", out v) && v is IEnumerable)
            foreach (object f in (IEnumerable)v) { var file = f as Dictionary<string, object>; if (file != null) files.Add(file); }
        return files;
    }

    static string Text(Dictionary<string, object> file, string name) { object v; return file.TryGetValue(name, out v) ? Convert.ToString(v) : ""; }

    void ShowState()
    {
        tray.Icon = Is("paused") ? iconOff : iconOn;
        tray.Text = Is("paused") ? "DesignTrace is off" : Is("refused") ? "DesignTrace needs a new Figma token" : "DesignTrace is on";
        if (!Is("refused")) told = false;
        else if (!told && !Is("paused"))
        {
            told = true;                                                          // once: nobody opens the window for months, so the icon has to say it
            tray.ShowBalloonTip(10000, "DesignTrace cannot read Figma", "The Figma token may have expired. Click here to paste a new one. Comments made in the meantime are read then.", ToolTipIcon.Warning);
        }
    }

    void Add(string text, Action action, bool ticked)
    {
        var item = new ToolStripMenuItem(text.Replace("&", "&&"));
        item.Checked = ticked;
        if (action == null) item.Enabled = false;
        else item.Click += delegate { action(); };
        menu.Items.Add(item);
    }

    void BuildMenu()
    {
        while (menu.Items.Count > 0) menu.Items[0].Dispose();
        var files = Files();
        bool ready = files.Count > 0;
        int problems = files.FindAll(delegate(Dictionary<string, object> f) { return Text(f, "problem") != ""; }).Count;

        Add(!ready ? "Set-up is not finished"
            : Is("paused") ? "DesignTrace is off"
            : problems > 0 ? "Running, but " + problems + (problems == 1 ? " file needs" : " files need") + " attention"
            : "Recording " + files.Count + (files.Count == 1 ? " Figma file" : " Figma files"), null, false);
        menu.Items.Add(new ToolStripSeparator());
        Add(ready ? "Open DesignTrace" : "Finish set-up", ShowScreen, false);
        menu.Items.Add(new ToolStripSeparator());
        if (ready && Is("paused")) Add("Turn on", delegate { Tell("/api/settings", new { paused = false }); }, false);
        else if (ready)
        {
            Add("Turn off (pause recording)", delegate { Tell("/api/settings", new { paused = true }); }, false);
            Add("Check Figma now", delegate { Tell("/api/sync", new { }); }, false);
        }
        bool atLogin = Is("startAtLogin");
        Add("Start when I log in", delegate { Tell("/api/settings", new { startAtLogin = !atLogin }); }, atLogin);
        menu.Items.Add(new ToolStripSeparator());
        Add("Quit DesignTrace (stops recording)", Quit, false);
    }

    /// The picture for this screen's icon size, from design/icons (put into the program by build.ps1).
    static Icon LoadIcon(string kind)
    {
        int want = SystemInformation.SmallIconSize.Width, size = 48;
        foreach (int s in new[] { 40, 32, 24, 20, 16 }) if (s >= want) size = s;
        using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(kind + "-" + size + ".png"))
        using (var bitmap = new Bitmap(stream)) return Icon.FromHandle(bitmap.GetHicon());
    }

    // ---- the automated check (smoke-test.ps1): press the menu items and write down what happens ----

    void Check()
    {
        var lines = new List<string>();
        Action<string> note = delegate(string label)
        {
            main.Send(delegate
            {
                BuildMenu();
                var items = new List<string>();
                foreach (ToolStripItem i in menu.Items) { var m = i as ToolStripMenuItem; items.Add(m == null ? "--" : m.Text + (m.Checked ? " [x]" : "")); }
                lines.Add(label + ": " + string.Join(" | ", items.ToArray()) + " (" + tray.Text + ")");
            }, null);
        };
        Action<string> press = delegate(string start)
        {
            main.Send(delegate
            {
                BuildMenu();
                foreach (ToolStripItem i in menu.Items) if (i.Text.StartsWith(start, StringComparison.Ordinal)) { i.PerformClick(); return; }
                lines.Add("MISSING: " + start);
            }, null);
            Thread.Sleep(5000);                                                   // longer than one refresh
        };
        note("menu");
        press("Start when I log in");
        note("after ticking");
        press("Start when I log in");
        note("after unticking");
        if (Files().Count > 0) { press("Turn o"); note("after the switch"); }
        File.WriteAllLines(report, lines.ToArray());
        OnMainThread(Quit);
    }

    public void Dispose()
    {
        StopEngine();
        timer.Dispose(); tray.Dispose(); menu.Dispose(); iconOn.Dispose(); iconOff.Dispose();
    }
}
