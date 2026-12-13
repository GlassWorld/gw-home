package com.gw.api.dto.work;

import java.time.OffsetDateTime;

public record WorkUnitResponse(
        String workUnitUuid,
        String title,
        String description,
        String category,
        String status,
        String useYn,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {
}
