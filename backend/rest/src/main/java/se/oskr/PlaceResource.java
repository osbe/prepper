package se.oskr;

import jakarta.annotation.security.RolesAllowed;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.NotFoundException;
import java.util.List;
import se.oskr.api.PlacesApi;
import se.oskr.core.service.PlaceService;
import se.oskr.model.Place;
import se.oskr.model.PlaceName;
import se.oskr.model.PlaceRequest;

@ApplicationScoped
public class PlaceResource implements PlacesApi {

  @Inject PlaceService placeService;

  @Override
  @RolesAllowed({"user", "admin"})
  public List<Place> listPlaces() {
    return placeService.list().stream().map(PlaceResource::toDto).toList();
  }

  @Override
  @RolesAllowed("admin")
  public Place savePlace(PlaceRequest body) {
    return toDto(placeService.save(body.getName(), body.getInside()));
  }

  @Override
  @RolesAllowed("admin")
  public Place renamePlace(Long id, PlaceName body) {
    return placeService
        .rename(id, body.getName())
        .map(PlaceResource::toDto)
        .orElseThrow(NotFoundException::new);
  }

  @Override
  @RolesAllowed("admin")
  public void deletePlace(Long id) {
    if (!placeService.delete(id)) throw new NotFoundException();
  }

  private static Place toDto(se.oskr.core.domain.Place place) {
    Place dto = new Place();
    dto.setId(place.id);
    dto.setName(place.name);
    dto.setInside(place.inside != null ? place.inside.name : null);
    return dto;
  }
}
