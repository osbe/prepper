package se.oskr.core.service;

/** The request makes sense, but not with things as they are now. */
public class ConflictException extends RuntimeException {
  ConflictException(String message) {
    super(message);
  }
}
