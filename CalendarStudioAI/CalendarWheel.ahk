#Requires AutoHotkey v2.0
#SingleInstance Force
; Only the focused numeric fields of Calendar Studio AI 3.2 in Illustrator.
SetTitleMatchMode(1)
#HotIf WinActive("Calendar Studio AI 3.2 [#] ahk_exe Illustrator.exe")
WheelUp::SendEvent("{Up}")
WheelDown::SendEvent("{Down}")
+WheelUp::SendEvent("+{Up}")
+WheelDown::SendEvent("+{Down}")
#HotIf
