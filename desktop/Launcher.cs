using System;
using System.Diagnostics;
using System.IO;

class Launcher
{
    static int Main(string[] args)
    {
        string folder = AppDomain.CurrentDomain.BaseDirectory;
        var start = new ProcessStartInfo(Path.Combine(folder, @"runtime\node.exe"), Array.IndexOf(args, "--no-browser") >= 0 ? "server.mjs --no-browser" : "server.mjs");
        start.WorkingDirectory = folder;
        start.UseShellExecute = false;
        Console.Title = "필지 일괄 조회";
        using (var server = Process.Start(start))
        {
            server.WaitForExit();
            return server.ExitCode;
        }
    }
}
