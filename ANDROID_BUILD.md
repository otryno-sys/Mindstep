# MINDSTEP 0.5.0 — Android WebView Wrapper

Wrapper Android nativo **zero-dipendenze** che racchiude il file originale [index.html](index.html) (invariato rispetto al commit `1ea0b3b77bc80ca5c12b167a7246b1cfd1acc0e5` su `main`) in una `android.webkit.WebView` completamente offline.

## Caratteristiche tecniche

- **Application ID:** `io.github.otrynosys.mindstep`
- **Versione / versionCode:** `0.5.0` / `500`
- **minSdk / targetSdk / compileSdk:** `26` (Android 8.0) / `35` (Android 15 — compatibile con Samsung Galaxy S25 Ultra Android 15/16) / `35`
- **Dipendenze esterne:** nessuna (puro Android SDK `android.webkit`, `android.app`, Storage Access Framework)
- **Offline garantito dal sistema operativo:** `AndroidManifest.xml` non dichiara alcun permesso, in particolare **assente `android.permission.INTERNET`**.
- **Origine locale stabile:** `shouldInterceptRequest` serve `assets/index.html` sull'origine `https://mindstep.local/index.html` con header `Content-Security-Policy` restrittivo (`default-src 'none'; connect-src 'none'; ...`) per garantire persistenza affidabile di `localStorage` tra riavvii e aggiornamenti senza server locali.
- **Import / Export JSON nativo Android:**
  - *Importazione* (`#impFile`, `#extImp`): `WebChromeClient.onShowFileChooser` → `Intent.ACTION_OPEN_DOCUMENT` con `type="*/*"` e `EXTRA_MIME_TYPES` (`application/json`, `text/plain`, `application/octet-stream`).
  - *Esportazione* (`ExportManager.download`): bridge `@JavascriptInterface` iniettato in `onPageFinished` (senza modificare `index.html`) → `Intent.ACTION_CREATE_DOCUMENT` (SAF) per salvare il `.json` ovunque sul dispositivo senza permessi storage.
- **Compatibilità display Galaxy S25 Ultra:** gestione `WindowInsets` (`systemBars`, `displayCutout`, `ime`), tema chiaro/scuro automatico (`#eef2f1` / `#101b1e`) e `configChanges` per evitare la perdita dello stato di sessione alla rotazione schermo.

## Build locale

```bash
export ANDROID_SDK_ROOT=/opt/android-sdk
cd android
gradle --no-daemon :app:assembleDebug
```

L'APK debug viene generato in `android/app/build/outputs/apk/debug/app-debug.apk`.

## Build automatica su GitHub Actions

Il workflow `.github/workflows/android-apk.yml` esegue:
1. `node tests/run_tests.mjs` (tutti i 24 test di MINDSTEP 0.5.0).
2. `gradle --no-daemon :app:assembleDebug`.
3. Verifica automatica di dimensione, SHA-256 e assenza di `android.permission.INTERNET` tramite `aapt2`.
4. Pubblicazione del solo artifact scaricabile `mindstep-0.5.0-debug-apk` (nessuna GitHub Release pubblica, nessuna pubblicazione su store).
