package se.oskr.core.domain;

/** What a person may do. Each level includes the ones before it. */
public enum Access {
  READ,
  WRITE,
  /** Also add and remove people. */
  MANAGE
}
