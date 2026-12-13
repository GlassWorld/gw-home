package com.gw.api.dto.note;

import com.fasterxml.jackson.databind.PropertyNamingStrategies;
import com.fasterxml.jackson.databind.annotation.JsonNaming;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class NoteDtos {
    private NoteDtos() { }

    public record Folder(String uuid, String name) { }
    public record SaveFolder(@NotBlank @Size(max = 50) String name) { }
    public record Check(@NotNull @Size(max = 500) String text, @NotNull Boolean done) { }
    public record Trash(@NotNull Boolean trashed, @Positive int version) { }

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record SaveNote(@NotNull @Size(max = 200) String title, @NotNull @Size(max = 100000) String body,
                           @Size(max = 100000) String code, UUID folderUuid, UUID workUnitUuid,
                           @NotNull @Size(max = 30) List<@NotBlank @Size(max = 40) String> tags,
                           @NotNull @Size(max = 200) List<@Valid @NotNull Check> checks,
                           boolean pinned, boolean starred, @PositiveOrZero int version) { }

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record Summary(String uuid, String title, String preview, String folderUuid, String workUnitUuid,
                          List<String> tags, boolean pinned, boolean starred, int version,
                          OffsetDateTime updatedAt, boolean trashed) { }

    public record Detail(Summary summary, String body, String code, List<Check> checks) { }
    public record Workspace(List<Folder> folders, List<Summary> notes) { }
}
