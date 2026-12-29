package se.oskr.core.service;

import se.oskr.core.domain.Area;
import se.oskr.core.domain.Category;
import se.oskr.core.domain.Tracking;
import se.oskr.core.domain.Unit;

/**
 * What a client sends for a product. Null in area, tracking or followsHousehold means "not said":
 * an update leaves it alone, so that older clients cannot erase it.
 */
public record ProductData(
    String name,
    Category category,
    Unit unit,
    double targetQuantity,
    String notes,
    Area area,
    Tracking tracking,
    Boolean followsHousehold,
    Integer kcalPer100) {}
