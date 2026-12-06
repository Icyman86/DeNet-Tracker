package net.denet.tracker;

import java.io.IOException;
import java.io.OutputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import javax.net.ssl.HttpsURLConnection;

final class Provider {
    private static final Set<String> RPC = new HashSet<>(Arrays.asList(
        "https://quicknode1.peaq.xyz/", "https://quicknode2.peaq.xyz/", "https://quicknode3.peaq.xyz/",
        "https://rpc.denetwork.xyz/", "https://evm.peaq.network/", "https://peaq.api.onfinality.io/public"));
    private static final Set<String> SUBSCAN = new HashSet<>(Arrays.asList(
        "https://peaq.api.subscan.io/api/scan/evm/erc721/collectibles",
        "https://peaq.api.subscan.io/api/scan/evm/transactions"));

    static HttpsURLConnection post(String endpoint, String json, String key) throws IOException {
        if ((!RPC.contains(endpoint) && !SUBSCAN.contains(endpoint)) || json == null)
            throw new IOException("Unknown data source");
        HttpsURLConnection connection = (HttpsURLConnection) new URL(endpoint).openConnection();
        try {
            connection.setInstanceFollowRedirects(false);
            connection.setUseCaches(false);
            connection.setConnectTimeout(8000);
            connection.setReadTimeout(12000);
            connection.setRequestMethod("POST");
            connection.setRequestProperty("Content-Type", "application/json");
            if (SUBSCAN.contains(endpoint) && key != null) connection.setRequestProperty("X-API-Key", key);
            connection.setDoOutput(true);
            byte[] body = json.getBytes(StandardCharsets.UTF_8);
            connection.setFixedLengthStreamingMode(body.length);
            try (OutputStream output = connection.getOutputStream()) { output.write(body); }
            return connection;
        } catch (IOException | RuntimeException error) {
            connection.disconnect();
            throw error;
        }
    }
}
