package se.oskr;

import io.quarkus.vertx.http.runtime.filters.Filters;
import io.vertx.core.http.HttpHeaders;
import io.vertx.core.net.SocketAddress;
import io.vertx.ext.web.RoutingContext;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.Map;
import org.eclipse.microprofile.config.inject.ConfigProperty;

/**
 * Makes it slow to guess passwords. It counts per address, not per person, so that nobody can lock
 * someone else out. Those who are already logged in are not affected.
 */
@ApplicationScoped
public class LoginLimiter {

  private static final int MAX_FAILURES = 10;
  private static final Duration PERIOD = Duration.ofMinutes(15);

  /** Before Quarkus checks the login, which has 200, and after CORS, which has 300. */
  private static final int FILTER_PRIORITY = 250;

  private record Failures(int count, Instant until) {}

  @ConfigProperty(name = "quarkus.http.auth.form.post-location")
  String loginPath;

  private final Map<String, Failures> failures = new HashMap<>();

  void register(@Observes Filters filters) {
    filters.register(
        context -> {
          boolean hasPassword =
              context.normalizedPath().equals(loginPath)
                  || context.request().headers().contains(HttpHeaders.AUTHORIZATION);
          long wait = hasPassword ? secondsToWait(context) : 0;
          if (wait > 0) {
            context.response().putHeader(HttpHeaders.RETRY_AFTER, String.valueOf(wait));
            context.response().setStatusCode(429).end();
          } else {
            context.next();
          }
        },
        FILTER_PRIORITY);
  }

  /** Zero when the address may try a password. */
  synchronized long secondsToWait(RoutingContext context) {
    Failures found = failures.get(address(context));
    if (found == null || found.count < MAX_FAILURES) return 0;
    return Math.max(0, Duration.between(Instant.now(), found.until).toSeconds());
  }

  synchronized void addFailure(RoutingContext context) {
    Instant now = Instant.now();
    failures.values().removeIf(old -> !old.until.isAfter(now));
    failures.merge(
        address(context),
        new Failures(1, now.plus(PERIOD)),
        (old, first) -> new Failures(old.count + 1, old.until));
  }

  private static String address(RoutingContext context) {
    SocketAddress remote = context.request().remoteAddress();
    // The proxy gives the address as text, which Vert.x may treat as a name
    String address = remote.hostAddress() != null ? remote.hostAddress() : remote.host();
    return network(address);
  }

  /** One IPv6 customer has at least the last four of the eight groups to choose addresses from. */
  static String network(String address) {
    if (!address.contains(":")) return address;
    try {
      // Only digits and colons, so this does not look up a name
      byte[] bytes = InetAddress.getByName(address).getAddress();
      return bytes.length == 4 ? address : HexFormat.of().formatHex(bytes, 0, 8);
    } catch (UnknownHostException e) {
      return address;
    }
  }
}
