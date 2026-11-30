package com.cablesoft.management;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.Settings;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.channels.FileChannel;

/**
 * Native Capacitor plugin for direct SQLite file copy-paste sync between
 * public Documents/CableSoftDB/masterdb.db and the app's internal SQLite database.
 */
@CapacitorPlugin(name = "DirectDb")
public class DirectDbPlugin extends Plugin {

    private static final String INTERNAL_DB_NAME = "cablesoft_masterdbSQLite.db";
    private static final String DOCS_FOLDER_NAME = "CableSoftDB";
    private static final String DOCS_DB_NAME = "masterdb.db";

    private boolean hasStoragePermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            return Environment.isExternalStorageManager();
        }
        return true;
    }

    private File getDocsDir() {
        File docs = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS);
        return new File(docs, DOCS_FOLDER_NAME);
    }

    private File getDocsDbFile() {
        return new File(getDocsDir(), DOCS_DB_NAME);
    }

    private File getInternalDbFile() {
        return getContext().getDatabasePath(INTERNAL_DB_NAME);
    }

    private void copyFile(File src, File dst) throws IOException {
        File parent = dst.getParentFile();
        if (parent != null && !parent.exists()) {
            parent.mkdirs();
        }
        try (FileInputStream inStream = new FileInputStream(src);
             FileOutputStream outStream = new FileOutputStream(dst);
             FileChannel inChannel = inStream.getChannel();
             FileChannel outChannel = outStream.getChannel()) {
            inChannel.transferTo(0, inChannel.size(), outChannel);
        }
    }

    private void deleteWalFiles(File dbFile) {
        File wal = new File(dbFile.getAbsolutePath() + "-wal");
        File shm = new File(dbFile.getAbsolutePath() + "-shm");
        if (wal.exists()) wal.delete();
        if (shm.exists()) shm.delete();
    }

    @PluginMethod
    public void checkStatus(PluginCall call) {
        boolean granted = hasStoragePermission();
        File docsDir = getDocsDir();
        File docsDb = getDocsDbFile();
        File internalDb = getInternalDbFile();

        if (granted && !docsDir.exists()) {
            docsDir.mkdirs();
        }

        JSObject ret = new JSObject();
        ret.put("granted", granted);
        ret.put("docsDir", docsDir.getAbsolutePath());
        ret.put("docsDbPath", docsDb.getAbsolutePath());
        ret.put("docsDbExists", docsDb.exists() && docsDb.length() > 0);
        ret.put("docsDbSize", docsDb.exists() ? docsDb.length() : 0);
        ret.put("docsDbModified", docsDb.exists() ? docsDb.lastModified() : 0);
        ret.put("internalDbExists", internalDb.exists() && internalDb.length() > 0);
        ret.put("internalDbSize", internalDb.exists() ? internalDb.length() : 0);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            if (!Environment.isExternalStorageManager()) {
                try {
                    Intent intent = new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION);
                    intent.setData(Uri.parse("package:" + getContext().getPackageName()));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(intent);
                } catch (Exception e) {
                    Intent intent = new Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION);
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(intent);
                }
            }
        }
        JSObject ret = new JSObject();
        ret.put("granted", hasStoragePermission());
        call.resolve(ret);
    }

    @PluginMethod
    public void syncOnStartup(PluginCall call) {
        JSObject ret = new JSObject();
        if (!hasStoragePermission()) {
            ret.put("synced", false);
            ret.put("reason", "permission_not_granted");
            call.resolve(ret);
            return;
        }

        try {
            File docsDir = getDocsDir();
            if (!docsDir.exists()) {
                docsDir.mkdirs();
            }

            File docsDb = getDocsDbFile();
            File internalDb = getInternalDbFile();

            if (docsDb.exists() && docsDb.length() > 0) {
                boolean shouldImport = !internalDb.exists()
                        || internalDb.length() == 0
                        || docsDb.lastModified() > internalDb.lastModified();

                if (shouldImport) {
                    deleteWalFiles(internalDb);
                    copyFile(docsDb, internalDb);
                    internalDb.setLastModified(docsDb.lastModified());
                    ret.put("synced", true);
                    ret.put("direction", "documents_to_app");
                    ret.put("size", docsDb.length());
                    call.resolve(ret);
                    return;
                }
            }

            ret.put("synced", false);
            ret.put("reason", "up_to_date");
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Startup sync failed: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void importFromDocuments(PluginCall call) {
        if (!hasStoragePermission()) {
            call.reject("Storage permission not granted. Tap 'Allow Documents Access' first.");
            return;
        }
        try {
            File docsDir = getDocsDir();
            if (!docsDir.exists()) {
                docsDir.mkdirs();
            }
            File docsDb = getDocsDbFile();
            if (!docsDb.exists() || docsDb.length() == 0) {
                call.reject("File not found: " + docsDb.getAbsolutePath());
                return;
            }
            File internalDb = getInternalDbFile();
            deleteWalFiles(internalDb);
            copyFile(docsDb, internalDb);
            internalDb.setLastModified(docsDb.lastModified());

            JSObject ret = new JSObject();
            ret.put("imported", true);
            ret.put("path", docsDb.getAbsolutePath());
            ret.put("size", docsDb.length());
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Import failed: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void exportToDocuments(PluginCall call) {
        if (!hasStoragePermission()) {
            call.reject("Storage permission not granted. Tap 'Allow Documents Access' first.");
            return;
        }
        try {
            File docsDir = getDocsDir();
            if (!docsDir.exists()) {
                docsDir.mkdirs();
            }
            File internalDb = getInternalDbFile();
            if (!internalDb.exists() || internalDb.length() == 0) {
                call.reject("App database does not exist yet.");
                return;
            }
            File docsDb = getDocsDbFile();
            copyFile(internalDb, docsDb);
            internalDb.setLastModified(docsDb.lastModified());

            JSObject ret = new JSObject();
            ret.put("exported", true);
            ret.put("path", docsDb.getAbsolutePath());
            ret.put("size", docsDb.length());
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Export failed: " + e.getMessage(), e);
        }
    }

    // Keep reference to offscreen WebView until Android PrintManager finishes creating the print job
    private WebView activePrintWebView;

    @PluginMethod
    public void printHtml(PluginCall call) {
        final String html = call.getString("html", "");
        final String jobName = call.getString("jobName", "CableSoft Report");
        final boolean landscape = Boolean.TRUE.equals(call.getBoolean("landscape", false));

        if (html == null || html.isEmpty()) {
            call.reject("No printable HTML content provided");
            return;
        }

        getActivity().runOnUiThread(() -> {
            try {
                WebView webView = new WebView(getActivity());
                webView.getSettings().setJavaScriptEnabled(false);
                webView.getSettings().setAllowFileAccess(true);
                webView.setWebViewClient(new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                        return false;
                    }

                    @Override
                    public void onPageFinished(WebView view, String url) {
                        PrintManager printManager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                        if (printManager == null) {
                            call.reject("Android Print service is unavailable on this device");
                            return;
                        }
                        PrintDocumentAdapter printAdapter = view.createPrintDocumentAdapter(jobName);
                        PrintAttributes.Builder attrBuilder = new PrintAttributes.Builder()
                                .setMediaSize(landscape
                                        ? PrintAttributes.MediaSize.ISO_A4.asLandscape()
                                        : PrintAttributes.MediaSize.ISO_A4)
                                .setMinMargins(PrintAttributes.Margins.NO_MARGINS);
                        printManager.print(jobName, printAdapter, attrBuilder.build());
                        activePrintWebView = null;

                        JSObject ret = new JSObject();
                        ret.put("started", true);
                        call.resolve(ret);
                    }
                });

                activePrintWebView = webView;
                webView.loadDataWithBaseURL(
                        "file:///android_asset/public/",
                        html,
                        "text/html",
                        "UTF-8",
                        null
                );
            } catch (Exception e) {
                activePrintWebView = null;
                call.reject("Android print failed: " + e.getMessage(), e);
            }
        });
    }

    private HttpURLConnection openConnectionFollowingRedirects(String urlStr) throws IOException {
        String current = urlStr;
        for (int i = 0; i < 6; i++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(current).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(30000);
            conn.setRequestProperty("User-Agent", "CableSoft-Android");
            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_PERM
                    || code == HttpURLConnection.HTTP_MOVED_TEMP
                    || code == HttpURLConnection.HTTP_SEE_OTHER
                    || code == 307
                    || code == 308) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null || location.isEmpty()) {
                    throw new IOException("Redirect without Location header");
                }
                current = location;
                continue;
            }
            if (code >= 400) {
                conn.disconnect();
                throw new IOException("HTTP " + code + " downloading APK");
            }
            return conn;
        }
        throw new IOException("Too many redirects while downloading APK");
    }

    @PluginMethod
    public void downloadAndInstallApk(PluginCall call) {
        final String url = call.getString("url", "");
        if (url == null || url.isEmpty()) {
            call.reject("Download URL is required");
            return;
        }

        // Check Android 8+ "Install unknown apps" permission first
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            if (!getContext().getPackageManager().canRequestPackageInstalls()) {
                Intent permIntent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
                permIntent.setData(Uri.parse("package:" + getContext().getPackageName()));
                permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(permIntent);

                JSObject ret = new JSObject();
                ret.put("needsPermission", true);
                call.resolve(ret);
                return;
            }
        }

        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                conn = openConnectionFollowingRedirects(url);
                long totalBytes = conn.getContentLengthLong();
                File apkFile = new File(getContext().getCacheDir(), "cablesoft_update.apk");

                try (InputStream in = new BufferedInputStream(conn.getInputStream());
                     FileOutputStream out = new FileOutputStream(apkFile)) {
                    byte[] buffer = new byte[16384];
                    long downloaded = 0;
                    long lastEmit = 0;
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                        downloaded += read;
                        long now = System.currentTimeMillis();
                        if (now - lastEmit >= 150) {
                            lastEmit = now;
                            JSObject progress = new JSObject();
                            int pct = totalBytes > 0
                                    ? (int) Math.min(100, Math.round((downloaded * 100.0) / totalBytes))
                                    : 0;
                            progress.put("percent", pct);
                            progress.put("transferred", downloaded);
                            progress.put("total", Math.max(0, totalBytes));
                            notifyListeners("apkDownloadProgress", progress);
                        }
                    }
                    JSObject doneProgress = new JSObject();
                    doneProgress.put("percent", 100);
                    doneProgress.put("transferred", downloaded);
                    doneProgress.put("total", totalBytes > 0 ? totalBytes : downloaded);
                    notifyListeners("apkDownloadProgress", doneProgress);
                }

                Uri apkUri = FileProvider.getUriForFile(
                        getContext(),
                        getContext().getPackageName() + ".fileprovider",
                        apkFile
                );
                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                installIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(installIntent);

                JSObject ret = new JSObject();
                ret.put("started", true);
                ret.put("path", apkFile.getAbsolutePath());
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("APK download failed: " + e.getMessage(), e);
            } finally {
                if (conn != null) conn.disconnect();
            }
        }).start();
    }
}
