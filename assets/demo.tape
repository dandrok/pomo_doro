# VHS Tape for pomo-doro-tui
Output assets/demo.gif

Set FontSize 14
Set Width 920
Set Height 600
Set Padding 12
Set Theme "Catppuccin Mocha"
Set WindowBar Colorful

Hide
Type "rm -rf /tmp/pomo-vhs-bin /tmp/pomo-vhs-demo /tmp/pomo-vhs-runtime"
Enter
Type "mkdir -p /tmp/pomo-vhs-bin /tmp/pomo-vhs-demo /tmp/pomo-vhs-runtime && chmod 700 /tmp/pomo-vhs-runtime"
Enter
Type `export POMO_REPO_DIR="$PWD" XDG_CONFIG_HOME="/tmp/pomo-vhs-demo" XDG_RUNTIME_DIR="/tmp/pomo-vhs-runtime" PATH="/tmp/pomo-vhs-bin:$PATH"`
Enter
Type `printf '#!/bin/sh\nexec node "%s/dist/cli.js" "$@"\n' "$POMO_REPO_DIR" > /tmp/pomo-vhs-bin/pomo && chmod +x /tmp/pomo-vhs-bin/pomo`
Enter
Type `pomo add "Review API PR" -t Review`
Enter
Sleep 500ms
Type `node -e 'const fs=require("fs"),p=require("path"),b="/tmp/pomo-vhs-demo",f=fs.readdirSync(b).map(d=>p.join(b,d,"config.json")).find(x=>fs.existsSync(x)),c=JSON.parse(fs.readFileSync(f,"utf8")),now=Date.now(),tags=["Coding","Review","Planning"];c.history=Array.from({length:56},(_,i)=>{const d=new Date(now-(55-i)*86400000).toISOString().slice(0,10),n=(i*3)%7+1,t=tags[i%tags.length];return{date:d,completedPomodoros:n,totalFocusSeconds:n*1500,tags:{[t]:{completedPomodoros:n,focusSeconds:n*1500}}}});fs.writeFileSync(f,JSON.stringify(c,null,2));'`
Enter
Sleep 500ms
Type "clear"
Enter
Sleep 300ms
Show

Type "pomo"
Enter
Sleep 1.5s

# Open Todo from Main Menu (New Session, Continue, Todo)
Down 2
Sleep 600ms
Enter
Sleep 1s

# Add a new task with Tab tag cycling (Review -> General -> Coding)
Type "a"
Sleep 700ms
Type@45ms "Ship release"
Sleep 500ms
Tab 2
Sleep 800ms
Enter
Sleep 1s

# Start a Focus Session directly on the selected task
Enter
Sleep 2.5s

# Open & Dismiss Contextual Help Overlay
Type "h"
Sleep 2s
Type "h"
Sleep 1s

# Mark the linked task done mid-session
Type "d"
Sleep 1.5s

# Demonstrate Pause & Resume
Type "p"
Sleep 1.2s
Type "p"
Sleep 1s

# Skip to Short Break
Type "s"
Sleep 1.8s

# Return to Todo, then Main Menu (shows Continue [Coding] & Todo [1/2])
Escape
Sleep 1.2s
Escape
Sleep 1.2s

# Navigate to History Dashboard
Down 3
Sleep 600ms
Enter
Sleep 3s

# Return to Main Menu and Exit
Escape
Sleep 1s
Down 6
Sleep 600ms
Enter
Sleep 1s

Hide
Type "rm -rf /tmp/pomo-vhs-bin /tmp/pomo-vhs-demo /tmp/pomo-vhs-runtime"
Enter
