---
name: create-service
description: Create a backend Service class with @Transactional, Mapper injection, and BusinessException handling.
metadata:
  tags: backend, service, spring, transactional
---

# create-service

## Use When

- A new Service class is needed for a domain
- Business logic must be added to an existing Service
- Mapper injection and transaction boundaries need to be set up

## Read First

- `docs/backend/backend-rules.md`

## Input

```
DOMAIN: {도메인명}
PURPOSE: {서비스가 수행하는 작업}
METHODS: {메서드 목록}
```

## Output

Provide implementation:

- `{project}-api/src/main/java/com/gw/api/service/{domain}/{Domain}Service.java`

## Must Follow

- `@Service` + `@RequiredArgsConstructor`
- Read methods: `@Transactional(readOnly = true)`
- Write methods: `@Transactional`
- Inject Mapper via constructor (`@RequiredArgsConstructor`)
- Null result → throw `BusinessException(ErrorCode.NOT_FOUND)`
- Follow the role comments, logging, and conversion responsibility in [backend-rules](../../../docs/backend/backend-rules.md).

## Never

- ❌ Include `_idx` in any return DTO
- ❌ Use JPA or `@Repository`
- ❌ Call other Services in a circular manner
- ❌ Add HTTP-layer logic (status codes, HttpServletRequest) to Service

## Example

This read-only list example follows the current `BoardService.getBoardPostList` flow. Imports are omitted. Use the actual domain Mapper, DTO, and convert methods rather than inventing parallel models.

```java
@Service
@RequiredArgsConstructor
@Slf4j
public class BoardService {

    private final BoardMapper boardMapper;

    @Transactional(readOnly = true)
    // 게시글 목록을 조회한다.
    public PageResponse<BoardPostSummaryResponse> getBoardPostList(BoardPostListRequest request) {
        log.info("getBoardPostList 시작");
        try {
            BrdPstListSrchVo query = BoardConvert.toSearchVo(request);
            List<BoardPostSummaryResponse> content = boardMapper.selectBoardPostList(query)
                    .stream()
                    .map(BoardConvert::toSummaryResponse)
                    .toList();
            long totalCount = boardMapper.countBoardPostList(query);
            PageResponse<BoardPostSummaryResponse> response = PageResponse.of(
                    content, query.getPage(), query.getSize(), totalCount);
            log.info("getBoardPostList 완료 - totalCount: {}", totalCount);
            return response;
        } catch (RuntimeException exception) {
            log.error("getBoardPostList 실패", exception);
            throw exception;
        }
    }
}
```
