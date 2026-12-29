package se.oskr.core.service;

import java.time.LocalDate;

/** What a client sends for a stock entry. No count means one on create, and unchanged on update. */
public record ItemData(
    double quantity,
    Integer count,
    String subType,
    LocalDate purchasedDate,
    LocalDate expiryDate,
    String location,
    String notes,
    Integer kcalPer100) {}
