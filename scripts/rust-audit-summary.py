"""Explain Cargo Audit's result without changing its exit status."""
import json
import subprocess
import sys
from pathlib import Path


def wasm_packages():
    tree = Path("wasm-tree.txt").read_text().splitlines()
    with Path("wasm-build.jsonl").open() as build:
        events = list(map(json.loads, build))
    if not tree or not events or events[-1] != {"reason": "build-finished", "success": True}:
        raise ValueError("Incomplete WASM build evidence")
    compiled = {e["target"]["name"] for e in events if e["reason"] == "compiler-artifact"}
    if "halal_donation" not in compiled:
        raise ValueError("Missing contract artifact")
    return {line.split()[0] for line in tree}, compiled


def summary(wasm_status):
    print("## Rust bağımlılıkları ve WASM\n")
    tree = compiled = None
    if wasm_status == "success":
        tree, compiled = wasm_packages()
        print("**WASM derlemesi başarılı.** Hedef `wasm32v1-none`.\n")
    else:
        print("**WASM kontrolü tamamlanamadı.** Bağımlılığın kapsamı bilinmiyor.\n")

    try:
        report = json.loads(Path("rust-audit.json").read_text())
        findings = report["vulnerabilities"]["list"]
    except (OSError, ValueError, KeyError, TypeError):
        print("Cargo Audit raporu okunamadı. Kurulum ve tarama günlüklerini inceleyin.")
        return 1

    print(f"**Cargo.lock taraması** · {len(findings)} güvenlik bulgusu\n")
    for finding in findings:
        advisory = finding["advisory"]["id"]
        package = finding["package"]
        name, version = package["name"], package["version"]
        patched = ", ".join(finding["versions"]["patched"]) or "Yayımlanmış düzeltme yok"
        print(f"### [{advisory}](https://rustsec.org/advisories/{advisory}.html) · `{name} {version}`\n")
        print(f"RustSec düzeltme aralığı · `{patched}`\n")
        if tree is not None:
            present = name in tree or name.replace("-", "_") in compiled
            if present:
                print("Bu paket adı WASM bağımlılık ağacında veya derleme çıktılarında bulundu. Sürümü inceleyin.\n")
            else:
                print("Bu paket adı WASM hedefinin normal bağımlılık ağacında ve derleme çıktılarında bulunmadı.\n")
        result = subprocess.run(
            ["cargo", "tree", "--locked", "--manifest-path", "contracts/halal-donation/Cargo.toml",
             "--invert", f"{name}@{version}", "--depth", "7"],
            capture_output=True, text=True, check=False,
        )
        if not result.returncode and result.stdout.strip():
            if advisory == "RUSTSEC-2026-0387" and "soroban-env-host" in result.stdout and "elliptic-curve v0.13." in result.stdout:
                print("Soroban’ın yerel test ortamı `elliptic-curve 0.13.x` üzerinden `crypto-bigint 0.5.x` gerektiriyor. "
                      "Soroban uyumlu bir sürüm yayımladığında kilit dosyasını güncelleyin ve taramayı tekrarlayın.\n")
            print("Yerel bağımlılık zinciri\n\n```text")
            print(result.stdout.strip()[:3000])
            print("```\n")
        else:
            print("Yerel bağımlılık zinciri belirlenemedi.\n")
    print("Tam kilit dosyası taraması, WASM sonucundan bağımsız olarak geçerlidir.")
    return 0


if __name__ == "__main__":
    sys.exit(summary(sys.argv[1]))
