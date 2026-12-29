package se.oskr;

import io.quarkus.security.identity.SecurityIdentity;
import io.quarkus.security.runtime.QuarkusPrincipal;
import io.quarkus.security.runtime.QuarkusSecurityIdentity;
import java.util.Set;
import se.oskr.core.domain.User;

/** What the rest of a request can know about who is logged in. */
final class Identities {

  static final String USER_ID = "userId";
  static final String USERNAME = "username";
  static final String IS_BUILT_IN = "isBuiltIn";

  private Identities() {}

  static SecurityIdentity of(User user) {
    return QuarkusSecurityIdentity.builder()
        // Quarkus puts the principal's name in the login cookie, and nothing else
        .setPrincipal(new QuarkusPrincipal(user.sessionKey))
        .addAttribute(USER_ID, user.id)
        .addAttribute(USERNAME, user.username)
        .addAttribute(IS_BUILT_IN, user.isBuiltIn())
        .addRoles(
            switch (user.access) {
              case READ -> Set.of("user");
              case WRITE -> Set.of("user", "admin");
              case MANAGE -> Set.of("user", "admin", "manager");
            })
        .build();
  }
}
