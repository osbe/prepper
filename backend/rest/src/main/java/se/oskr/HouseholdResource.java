package se.oskr;

import jakarta.annotation.security.RolesAllowed;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.NotFoundException;
import java.util.List;
import se.oskr.api.HouseholdApi;
import se.oskr.core.service.HouseholdService;
import se.oskr.model.Household;
import se.oskr.model.HouseholdRequest;

@ApplicationScoped
public class HouseholdResource implements HouseholdApi {

  @Inject HouseholdService householdService;

  @Inject ProductMapper productMapper;

  @Override
  @RolesAllowed({"user", "admin"})
  public Household getHousehold() {
    return householdService
        .find()
        .map(HouseholdResource::toDto)
        .orElseThrow(NotFoundException::new);
  }

  @Override
  @RolesAllowed("admin")
  public Household saveHousehold(HouseholdRequest body) {
    var starterNeeds =
        body.getStarterNeeds() != null
            ? body.getStarterNeeds()
            : List.<se.oskr.model.ProductRequest>of();
    return toDto(
        householdService.save(
            body.getPeople(),
            body.getDays(),
            body.getCheckEveryMonths(),
            body.getKcalPerPersonDay(),
            starterNeeds.stream().map(productMapper::toData).toList()));
  }

  private static Household toDto(se.oskr.core.domain.Household household) {
    Household dto = new Household();
    dto.setPeople(household.people);
    dto.setDays(household.days);
    dto.setCheckEveryMonths(household.checkEveryMonths);
    dto.setKcalPerPersonDay(household.kcalPerPersonDay);
    return dto;
  }
}
