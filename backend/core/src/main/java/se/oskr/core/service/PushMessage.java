package se.oskr.core.service;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

/** What the web app's service worker gets. It has the texts, so there are none here. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record PushMessage(Type type, Long count, List<String> names, String language) {

  public enum Type {
    CHECK_DUE,
    EXPIRING,
    BACKUP_LATE,
    TEST
  }

  static PushMessage of(Type type, Long count, List<String> names) {
    return new PushMessage(type, count, names, null);
  }

  PushMessage in(String language) {
    return new PushMessage(type, count, names, language);
  }
}
