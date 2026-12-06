package net.denet.tracker;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Locale;

final class ServerAddress {
    private ServerAddress() {}

    static URI parse(String input) throws URISyntaxException {
        URI uri = new URI(input.trim()).parseServerAuthority();
        String path = uri.getRawPath();
        URI origin = origin(uri);
        if (origin == null || path == null || (!path.isEmpty() && !path.equals("/")) ||
                uri.getRawQuery() != null || uri.getRawFragment() != null) {
            throw new URISyntaxException(input, "Expected a tracker server address");
        }
        return origin;
    }

    static URI origin(URI uri) {
        String scheme = uri.getScheme();
        String host = uri.getHost();
        int port = uri.getPort();
        if (host == null || scheme == null || uri.getRawUserInfo() != null || port == 0 || port > 65535) return null;
        scheme = scheme.toLowerCase(Locale.ROOT);
        host = host.toLowerCase(Locale.ROOT);
        if (!scheme.equals("https") && !(scheme.equals("http") && privateIpv4(host))) return null;
        if ((scheme.equals("https") && port == 443) || (scheme.equals("http") && port == 80)) port = -1;
        try {
            return new URI(scheme, null, host, port, "/", null, null);
        } catch (URISyntaxException invalid) {
            return null;
        }
    }

    static boolean sameOrigin(URI server, String requestUrl) {
        try {
            return server != null && server.equals(origin(new URI(requestUrl)));
        } catch (URISyntaxException invalid) {
            return false;
        }
    }

    private static boolean privateIpv4(String host) {
        String[] parts = host.split("\\.", -1);
        if (parts.length != 4) return false;
        int[] bytes = new int[4];
        for (int i = 0; i < parts.length; i++) {
            if (!parts[i].matches("0|[1-9][0-9]{0,2}")) return false;
            bytes[i] = Integer.parseInt(parts[i]);
            if (bytes[i] > 255) return false;
        }
        return bytes[0] == 10 || bytes[0] == 127 ||
                (bytes[0] == 192 && bytes[1] == 168) ||
                (bytes[0] == 172 && bytes[1] >= 16 && bytes[1] <= 31);
    }
}
