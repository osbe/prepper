package se.oskr;

import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.ExceptionMapper;
import jakarta.ws.rs.ext.Provider;
import se.oskr.core.service.PlaceService.PlaceConflictException;

@Provider
public class PlaceConflictExceptionMapper implements ExceptionMapper<PlaceConflictException> {

  @Override
  public Response toResponse(PlaceConflictException e) {
    return Response.status(Response.Status.CONFLICT)
        .type(MediaType.TEXT_PLAIN)
        .entity(e.getMessage())
        .build();
  }
}
