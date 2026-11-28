import { Type } from "class-transformer";
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";

// The one query contract of the owner's long lists (T1; S2): the guestbook's moderation list and the guestbook album
// both page newest first through an opaque cursor, with a bounded page size. Two modules own those routes (`invitations`
// and `media`), so the shape they accept lives here instead of being stated twice and drifting apart.
//
// Both values are optional. A request that names neither answers exactly what the read answered before pagination
// existed — the newest page of its own current bound — so a web deployed before this contract keeps working, and only
// fields are added to the answer (L20). The cursor is opaque: it is the last row's `(createdAt, id)` position encoded by
// `application/invitation-cursor`, and a value this API did not write is a 400 `INVALID_CURSOR` rather than a silent
// restart of the list.

/**
 * The largest page a client may ask for. The lists are the owner's own screens, which show one page of a bounded number
 * of rows per «Ver más» step, so a request cannot ask for the whole list in one answer.
 */
export const OWNER_LIST_MAX_PAGE_SIZE = 100;

/** The longest cursor this API writes; a longer value cannot be one of its own. */
export const OWNER_LIST_CURSOR_MAX_LENGTH = 200;

export class OwnerListPageQueryDto {
  /**
   * The cursor a previous page answered, or nothing for the first page. An empty value is read as no cursor, so a link
   * that renders `?cursor=` reaches the first page instead of a 400.
   */
  @IsOptional()
  @IsString()
  @MaxLength(OWNER_LIST_CURSOR_MAX_LENGTH)
  cursor?: string;

  /**
   * How many rows this page asks for. Omitted means the read's own current bound, which is what a client built before
   * pagination expects; a value past `OWNER_LIST_MAX_PAGE_SIZE` is refused by the global pipe.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(OWNER_LIST_MAX_PAGE_SIZE)
  limit?: number;
}

/** One page as the use cases read it: the cursor (null for the first page) and the resolved page size. */
export interface OwnerListPageRequest {
  readonly cursor: string | null;
  readonly limit: number;
}

/**
 * The page a request names, with an absent or empty cursor and an absent page size resolved: `defaultLimit` is the
 * read's own current bound, so the first page of an older client is unchanged.
 */
export function ownerListPageOf(
  query: OwnerListPageQueryDto,
  defaultLimit: number,
): OwnerListPageRequest {
  return {
    cursor: query.cursor === undefined || query.cursor === "" ? null : query.cursor,
    limit: query.limit ?? defaultLimit,
  };
}
