#!/usr/bin/env python3
"""Generate the new trainer recordings on macOS, with the original Apple voices.
No changes are pushed until the user confirms. Existing recording files are not changed.
"""
import json, os, re, subprocess, sys, tempfile
from pathlib import Path

REPO = "https://github.com/JirkaMUC/tschechisch.git"
VOICE = {"cs": "Zuzana (Premium)", "de": "Viktor (Enhanced)"}
def run(*a, cwd=None, capture=False):
    return subprocess.run(a, cwd=cwd, check=True, text=True, capture_output=capture)
def main():
    if sys.platform != "darwin":
        sys.exit("Dieses Skript benötigt macOS und die installierten Apple-Stimmen.")
    print("Benötigte Stimmen: Zuzana (Premium) und Viktor (Enhanced).")
    # Verify both voices can actually speak. Do not silently substitute another voice.
    with tempfile.TemporaryDirectory(prefix="trainer-voice-test-") as work:
        for lang, voice in VOICE.items():
            try:
                run("/usr/bin/say", "-v", voice, "-o", str(Path(work) / (lang+".aiff")), "Test.")
            except subprocess.CalledProcessError:
                sys.exit("Stimme nicht verfügbar: "+voice+". Bitte in macOS installieren und erneut starten.")
    root=Path(tempfile.mkdtemp(prefix="Tschechisch-Audio-"))
    print("Arbeitskopie:",root)
    run("git","clone","--depth","1",REPO,str(root))
    pending=json.loads((root/"pending-audio-20261229.json").read_text())
    manifest_path=root/"audio-offline.json"; manifest=json.loads(manifest_path.read_text())
    known={x["path"]:x for x in manifest["files"]}
    changed=[]
    for i,item in enumerate(pending,1):
        rel=item["path"]
        if not re.fullmatch(r"(audio|audio-de-viktor)/[0-9a-f]{64}\.m4a",rel):
            raise ValueError("Ungültiger Aufnahmepfad: "+rel)
        dest=root/rel
        if dest.exists():
            if rel not in known or dest.stat().st_size!=known[rel]["bytes"]:
                raise RuntimeError("Existierende Aufnahme ohne passende Manifestangabe: "+rel)
            continue
        print(f"{i}/{len(pending)} {item['text']}")
        with tempfile.TemporaryDirectory(prefix="trainer-audio-") as work:
            aiff=Path(work)/"speech.aiff"
            out=Path(work)/"speech.m4a"
            run("/usr/bin/say","-v",VOICE[item["lang"]],"-o",str(aiff),item["text"])
            # 22.05 kHz, mono AAC, as in the trainer's background track.
            run("/usr/bin/afconvert","-f","m4af","-d","aac@22050","-c","1",str(aiff),str(out))
            if out.stat().st_size<100:raise RuntimeError("Unvollständige Aufnahme: "+item["text"])
            dest.parent.mkdir(parents=True,exist_ok=True)
            dest.write_bytes(out.read_bytes())
        known[rel]={"path":rel,"bytes":dest.stat().st_size}
        changed.append(rel)
    if not changed:
        print("Alle Aufnahmen sind bereits im Repository vorhanden.")
        return
    manifest["files"]=sorted(known.values(),key=lambda x:x["path"])
    manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,separators=(",",":"))+"\n")
    print(f"{len(changed)} Aufnahmen fertig. Bestehende Audiodateien wurden nicht geändert.")
    if input("Die neuen Aufnahmen jetzt auf GitHub veröffentlichen? [j/N] ").strip().lower() not in ("j","ja","y","yes"):
        print("Nicht veröffentlicht. Arbeitskopie bleibt erhalten:",root)
        return
    run("git","add","--","audio-offline.json",*changed,cwd=root)
    run("git","commit","-m","Ergänze Zuzana/Viktor-Aufnahmen für neue Grundwörter",cwd=root)
    run("git","push","origin","HEAD:main",cwd=root)
    print("Veröffentlicht. Trainer auf Mac und iPhone mit Internetverbindung neu öffnen.")
if __name__=="__main__":
    main()
