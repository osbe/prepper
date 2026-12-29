package se.oskr;

import io.quarkus.elytron.security.common.BcryptUtil;
import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.transaction.Transactional;
import se.oskr.core.domain.Access;
import se.oskr.core.domain.User;

/** Gives the tests someone who may only read: "user", with the password "user". */
@ApplicationScoped
public class ReadOnlyUser {

  @Transactional
  void add(@Observes StartupEvent event) {
    User user = new User();
    user.username = "user";
    user.password = BcryptUtil.bcryptHash("user");
    user.access = Access.READ;
    user.sessionKey = "read-only-user";
    user.persist();
  }
}
