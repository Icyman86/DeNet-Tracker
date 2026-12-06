package net.denet.tracker;

import java.net.URI;
import java.net.URISyntaxException;

public final class ServerAddressTest {
    public static void main(String[] args) throws Exception {
        URI local = ServerAddress.parse(" http://192.168.1.50:3000 ");
        check(local.toString().equals("http://192.168.1.50:3000/"));
        check(ServerAddress.sameOrigin(local, "http://192.168.1.50:3000/api/rankings"));
        check(!ServerAddress.sameOrigin(local, "http://192.168.1.50:3001/"));
        URI https = ServerAddress.parse("https://Tracker.example:443/");
        check(ServerAddress.sameOrigin(https, "https://tracker.example/#rankings"));
        for (String invalid : new String[] {
            "http://tracker.example", "http://172.32.0.1", "http://169.254.169.254/",
            "http://192.168.000.1", "http://192.168.1.50:0", "http://192.168.1.50:65536",
            "https://name:password@tracker.example", "https://tracker.example/path",
            "https://tracker.example/?key=value", "https://tracker.example/#rankings",
            "file:///data/local/tmp/test", "javascript:alert(1)"
        }) {
            try {
                ServerAddress.parse(invalid);
                throw new AssertionError("Unexpectedly accepted " + invalid);
            } catch (URISyntaxException expected) {}
        }
        check(ServerAddress.parse("http://10.1.2.3").toString().equals("http://10.1.2.3/"));
        check(ServerAddress.parse("http://172.31.0.1").toString().equals("http://172.31.0.1/"));
        System.out.println("Android server URL and origin checks passed.");
    }

    private static void check(boolean condition) {
        if (!condition) throw new AssertionError();
    }
}
