# Closes the program's windows the way a player does with the X (a WM_CLOSE posted to each visible top-level window of the program and the processes
# it started), and lists the windows it found. Used by smoke.mjs on Windows; prints what it saw so that a close that does nothing can be understood.
param([int]$RootPid)
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public class PPWin {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc p, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  public static List<string> Close(HashSet<uint> pids) {
    var seen = new List<string>();
    EnumWindows((h, l) => {
      uint pid; GetWindowThreadProcessId(h, out pid);
      if (!pids.Contains(pid)) return true;
      bool vis = IsWindowVisible(h);
      var c = new StringBuilder(128); GetClassName(h, c, 128);
      var t = new StringBuilder(256); GetWindowText(h, t, 256);
      bool posted = false;
      if (vis && t.Length > 0) posted = PostMessage(h, 0x10, IntPtr.Zero, IntPtr.Zero);
      seen.Add(pid + " " + (vis ? "visible" : "hidden") + " " + c + " '" + t + "'" + (posted ? " WM_CLOSE posted" : ""));
      return true;
    }, IntPtr.Zero);
    return seen;
  }
}
'@
$ids = New-Object 'System.Collections.Generic.HashSet[uint32]'
[void]$ids.Add([uint32]$RootPid)
$all = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId
$grew = $true
while ($grew) {
  $grew = $false
  foreach ($p in $all) { if ($ids.Contains([uint32]$p.ParentProcessId) -and $ids.Add([uint32]$p.ProcessId)) { $grew = $true } }
}
[PPWin]::Close($ids) | ForEach-Object { Write-Output $_ }
