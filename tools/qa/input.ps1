# The tester's hands and eyes on Windows: a persistent helper that reads one command a line on stdin and answers one line ("OK ..." or "ERR ...").
# Real input (SendInput), the window's place, pictures of the screen. It knows nothing of the game. Used by tools/qa/lib.mjs.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @"
using System; using System.Runtime.InteropServices;
public static class W {
  [StructLayout(LayoutKind.Sequential)] public struct MOUSEINPUT { public int dx, dy; public uint mouseData, dwFlags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] public struct KEYBDINPUT { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] public struct U { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
  [StructLayout(LayoutKind.Sequential)] public struct INPUT { public uint type; public U u; }
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int l, t, r, b; }
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int x, y; }
  [StructLayout(LayoutKind.Sequential)] public struct DEVMODE {
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dmDeviceName;
    public short dmSpecVersion, dmDriverVersion, dmSize, dmDriverExtra; public int dmFields;
    public int dmPositionX, dmPositionY; public int dmDisplayOrientation, dmDisplayFixedOutput;
    public short dmColor, dmDuplex, dmYResolution, dmTTOption, dmCollate;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dmFormName;
    public short dmLogPixels; public int dmBitsPerPel, dmPelsWidth, dmPelsHeight, dmDisplayFlags, dmDisplayFrequency;
    public int dmICMMethod, dmICMIntent, dmMediaType, dmDitherType, dmReserved1, dmReserved2, dmPanningWidth, dmPanningHeight; }
  public static void Key(ushort vk, bool up) {
    INPUT i = new INPUT(); i.type = 1; i.u.ki.vk = vk; i.u.ki.scan = (ushort)MapVirtualKey(vk, 0);
    uint f = up ? 2u : 0u; if (vk == 0x25 || vk == 0x26 || vk == 0x27 || vk == 0x28 || vk == 0x2E) f |= 1u; i.u.ki.flags = f;
    SendInput(1, new INPUT[] { i }, Marshal.SizeOf(typeof(INPUT))); }
  public static void Mouse(uint flags, uint data) {
    INPUT i = new INPUT(); i.type = 0; i.u.mi.dwFlags = flags; i.u.mi.mouseData = data;
    SendInput(1, new INPUT[] { i }, Marshal.SizeOf(typeof(INPUT))); }
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
  [DllImport("user32.dll", SetLastError = true)] public static extern uint SendInput(uint n, INPUT[] i, int size);
  [DllImport("user32.dll")] public static extern uint MapVirtualKey(uint code, uint type);
  [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h, ref POINT p);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hh, uint f);
  [DllImport("user32.dll")] public static extern int GetSystemMetrics(int i);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern int ChangeDisplaySettings(ref DEVMODE d, int flags);
  [DllImport("user32.dll")] public static extern bool EnumDisplaySettings(string dev, int mode, ref DEVMODE d);
  [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr h);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
}
"@
[void][W]::SetProcessDPIAware()
$KEYS = @{ ESC=0x1B; TAB=0x09; ENTER=0x0D; SPACE=0x20; SHIFT=0x10; CTRL=0x11; ALT=0x12; BACK=0x08; DEL=0x2E; LEFT=0x25; UP=0x26; RIGHT=0x27; DOWN=0x28; WIN=0x5B; PLUS=0xBB; MINUS=0xBD }
for ($i = 1; $i -le 12; $i++) { $KEYS["F$i"] = 0x6F + $i }
foreach ($c in [char[]]'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') { $KEYS["$c"] = [int]$c }
function Vk($n) { $k = $n.ToUpper(); if ($KEYS.ContainsKey($k)) { return [int]$KEYS[$k] }; throw "unknown key $n" }
function Send-Key($vk, $up) { [W]::Key([uint16]$vk, [bool]$up) }
function Send-Mouse($flags, $data = 0) { [W]::Mouse([uint32]$flags, [uint32]$data) }
function Game-Window($procId) {
  $p = $null
  if ($procId) { $p = Get-Process -Id $procId -ErrorAction SilentlyContinue }
  if (-not $p -or $p.MainWindowHandle -eq 0) { $p = Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -like $script:title } | Select-Object -First 1 }
  if (-not $p) { throw "no window" }
  return $p.MainWindowHandle
}
$script:title = '*'
function Do-Keys($spec, $holdMs) {
  $parts = $spec.Split('+'); $vks = @($parts | ForEach-Object { Vk $_ })
  foreach ($v in $vks) { Send-Key $v $false; Start-Sleep -Milliseconds 30 }
  if ($holdMs -gt 0) { Start-Sleep -Milliseconds $holdMs } else { Start-Sleep -Milliseconds 50 }
  [array]::Reverse($vks); foreach ($v in $vks) { Send-Key $v $true; Start-Sleep -Milliseconds 30 }
}
[Console]::Out.WriteLine("READY"); [Console]::Out.Flush()
while ($null -ne ($line = [Console]::In.ReadLine())) {
  $a = $line.Trim() -split ' '
  try {
    $r = 'OK'
    switch ($a[0]) {
      'title' { $script:title = ($line.Substring(6)) }
      'client' { $h = Game-Window $a[1]; $rc = New-Object W+RECT; [void][W]::GetClientRect($h, [ref]$rc); $p = New-Object W+POINT; [void][W]::ClientToScreen($h, [ref]$p)
                 $w = New-Object W+RECT; [void][W]::GetWindowRect($h, [ref]$w)
                 $r = "OK $($p.x) $($p.y) $($rc.r) $($rc.b) win $($w.l) $($w.t) $($w.r - $w.l) $($w.b - $w.t) iconic $([W]::IsIconic($h)) visible $([W]::IsWindowVisible($h)) fg $($h -eq [W]::GetForegroundWindow())" }
      'wtitle' { $r = 'OK ' + (Get-Process -Id ([int]$a[1])).MainWindowTitle }
      'focus' { $h = Game-Window $a[1]; if ([W]::IsIconic($h)) { [void][W]::ShowWindow($h, 9) }; [void][W]::SetForegroundWindow($h) }
      'minimize' { $h = Game-Window $a[1]; [void][W]::ShowWindow($h, 6) }
      'restore' { $h = Game-Window $a[1]; [void][W]::ShowWindow($h, 9); [void][W]::SetForegroundWindow($h) }
      'place' { $h = Game-Window $a[1]; [void][W]::ShowWindow($h, 9); [void][W]::SetWindowPos($h, [IntPtr]::Zero, [int]$a[2], [int]$a[3], [int]$a[4], [int]$a[5], 0x0044) }
      'close' { $h = Game-Window $a[1]; [void][W]::PostMessage($h, 0x10, [IntPtr]::Zero, [IntPtr]::Zero) }
      'screen' { $r = "OK $([W]::GetSystemMetrics(0)) $([W]::GetSystemMetrics(1))" }
      'move' { [void][W]::SetCursorPos([int]$a[1], [int]$a[2]) }
      'down' { Send-Mouse 2 }
      'up' { Send-Mouse 4 }
      'click' { [void][W]::SetCursorPos([int]$a[1], [int]$a[2]); Start-Sleep -Milliseconds 60
                if ($a[3] -eq 'right') { Send-Mouse 8; Start-Sleep -Milliseconds 40; Send-Mouse 16 }
                elseif ($a[3] -eq 'back') { Send-Mouse 0x80 1; Start-Sleep -Milliseconds 40; Send-Mouse 0x100 1 }
                elseif ($a[3] -eq 'forward') { Send-Mouse 0x80 2; Start-Sleep -Milliseconds 40; Send-Mouse 0x100 2 }
                else { Send-Mouse 2; Start-Sleep -Milliseconds 50; Send-Mouse 4 } }
      'key' { Do-Keys $a[1] ([int]($a[2] + 0)) }
      'keydown' { Send-Key (Vk $a[1]) $false }
      'keyup' { Send-Key (Vk $a[1]) $true }
      'modes' { $d = New-Object W+DEVMODE; $d.dmSize = [int16][Runtime.InteropServices.Marshal]::SizeOf([type][W+DEVMODE]); $seen = @{}; $n = 0
                while ([W]::EnumDisplaySettings($null, $n, [ref]$d)) { $seen["$($d.dmPelsWidth)x$($d.dmPelsHeight)"] = 1; $n++ }
                $r = "OK " + (($seen.Keys | Sort-Object) -join ',') }
      'setres' { $d = New-Object W+DEVMODE; $d.dmSize = [int16][Runtime.InteropServices.Marshal]::SizeOf([type][W+DEVMODE])
                 [void][W]::EnumDisplaySettings($null, -1, [ref]$d); $d.dmPelsWidth = [int]$a[1]; $d.dmPelsHeight = [int]$a[2]; $d.dmFields = 0x180000
                 $r = "OK code $([W]::ChangeDisplaySettings([ref]$d, 0)) now $([W]::GetSystemMetrics(0))x$([W]::GetSystemMetrics(1))" }
      'shot' { $path = $a[1]; if ($a.Count -ge 6) { $x = [int]$a[2]; $y = [int]$a[3]; $w = [int]$a[4]; $hh = [int]$a[5] } else { $x = 0; $y = 0; $w = [W]::GetSystemMetrics(0); $hh = [W]::GetSystemMetrics(1) }
               $bmp = New-Object System.Drawing.Bitmap $w, $hh; $g = [System.Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($x, $y, 0, 0, $bmp.Size)
               $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $bmp.Dispose() }
      'quit' { exit 0 }
      default { throw "unknown command $($a[0])" }
    }
    [Console]::Out.WriteLine($r)
  } catch { [Console]::Out.WriteLine("ERR " + ($_.Exception.Message -replace "`r|`n", ' ')) }
  [Console]::Out.Flush()
}
