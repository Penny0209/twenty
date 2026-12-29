import { Test } from '@nestjs/testing';

import { QUERY_MAX_RECORDS } from 'twenty-shared/constants';

import { GroupByArgProcessorService } from 'src/engine/api/common/common-args-processors/group-by-arg-processor/group-by-arg-processor.service';
import { CommonGroupByQueryRunnerService } from 'src/engine/api/common/common-query-runners/common-group-by-query-runner.service';
import { type WorkspaceAuthContext } from 'src/engine/core-modules/auth/types/workspace-auth-context.type';
import { CommonApiContextBuilderService } from 'src/engine/core-modules/record-crud/services/common-api-context-builder.service';
import { GroupByRecordsService } from 'src/engine/core-modules/record-crud/services/group-by-records.service';

describe('GroupByRecordsService', () => {
  it.each([
    { size: 0, limit: 50, returned: 0, hasMore: false },
    { size: 49, limit: 50, returned: 49, hasMore: false },
    { size: 50, limit: 50, returned: 50, hasMore: false },
    { size: 51, limit: 50, returned: 50, hasMore: true },
    { size: 3, limit: 2, returned: 2, hasMore: true },
    {
      size: QUERY_MAX_RECORDS,
      limit: undefined,
      returned: QUERY_MAX_RECORDS,
      hasMore: false,
    },
    {
      size: QUERY_MAX_RECORDS + 1,
      limit: QUERY_MAX_RECORDS + 1,
      returned: QUERY_MAX_RECORDS,
      hasMore: true,
    },
  ])(
    'returns $returned of $size groups with limit $limit (hasMoreGroups=$hasMore)',
    async ({ size, limit, returned, hasMore }) => {
      const rows = Array.from({ length: size }, (_, index) => ({
        groupByDimensionValues: [String(index)],
        count: size - index,
      }));
      const execute = jest.fn(
        async ({ limit: queryLimit }: { limit: number }) => ({
          results: rows.slice(0, queryLimit),
        }),
      );
      const module = await Test.createTestingModule({
        providers: [
          GroupByRecordsService,
          { provide: CommonGroupByQueryRunnerService, useValue: { execute } },
          {
            provide: CommonApiContextBuilderService,
            useValue: { build: jest.fn().mockResolvedValue({}) },
          },
          {
            provide: GroupByArgProcessorService,
            useValue: {
              getAvailableAggregations: () => [],
              resolveToolAggregateFieldKeyOrThrow: () => 'count',
            },
          },
        ],
      }).compile();

      const { result, message } = await module
        .get(GroupByRecordsService)
        .execute({
          objectName: 'company',
          groupBy: [{ name: true }],
          limit,
          authContext: {} as WorkspaceAuthContext,
        });

      expect(execute).toHaveBeenCalledTimes(1);
      expect(result?.groupCount).toBe(returned);
      expect(result?.groups).toEqual(
        rows.slice(0, returned).map((row) => ({
          dimensions: row.groupByDimensionValues,
          value: row.count,
        })),
      );
      expect(result?.hasMoreGroups).toBe(hasMore);
      expect(message.includes('partial results')).toBe(hasMore);
    },
  );
});
