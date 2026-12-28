import { Test } from '@nestjs/testing';

import { ToolCategory } from 'twenty-shared/ai';

import { type WorkspaceAuthContext } from 'src/engine/core-modules/auth/types/workspace-auth-context.type';
import { FIND_RECORDS_TOOL_DEFAULT_LIMIT } from 'src/engine/core-modules/record-crud/constants/find-records-tool-default-limit.constant';
import { GROUP_BY_RECORDS_TOOL_DEFAULT_LIMIT } from 'src/engine/core-modules/record-crud/constants/group-by-records-tool-default-limit.constant';
import { FindRecordsService } from 'src/engine/core-modules/record-crud/services/find-records.service';
import { GroupByRecordsService } from 'src/engine/core-modules/record-crud/services/group-by-records.service';
import { DatabaseToolProvider } from 'src/engine/core-modules/tool-provider/providers/database-tool.provider';

describe('DatabaseToolProvider read limits', () => {
  const find = jest.fn();
  const group = jest.fn();
  let provider: DatabaseToolProvider;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      providers: [
        DatabaseToolProvider,
        { provide: FindRecordsService, useValue: { execute: find } },
        { provide: GroupByRecordsService, useValue: { execute: group } },
      ],
    })
      .useMocker(() => ({}))
      .compile();

    provider = module.get(DatabaseToolProvider);
  });

  const execute = (
    operation: 'find_many' | 'group_by' | 'find_one',
    args: Record<string, unknown>,
  ) =>
    provider.execute({
      descriptor: {
        name:
          operation === 'find_one'
            ? 'find_one_company'
            : `${operation}_companies`,
        label: operation,
        description: '',
        category: ToolCategory.DATABASE_CRUD,
        executionRef: {
          kind: 'database_crud',
          objectNameSingular: 'company',
          operation,
        },
      },
      args,
      context: {
        workspaceId: 'workspace-id',
        authContext: {} as WorkspaceAuthContext,
      },
    });

  it.each([
    { args: {}, expected: FIND_RECORDS_TOOL_DEFAULT_LIMIT },
    { args: { limit: 3 }, expected: 3 },
    { args: { limit: 25 }, expected: 25 },
  ])('find_many forwards a limit of $expected', async ({ args, expected }) => {
    await execute('find_many', { select: ['id'], offset: 10, ...args });

    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({ limit: expected, select: ['id'], offset: 10 }),
    );
  });

  it.each([
    { args: {}, expected: GROUP_BY_RECORDS_TOOL_DEFAULT_LIMIT },
    { args: { limit: 4 }, expected: 4 },
    { args: { limit: 55 }, expected: 55 },
  ])('group_by forwards a limit of $expected', async ({ args, expected }) => {
    const groupBy = [{ name: true }];

    await execute('group_by', { groupBy, ...args });

    expect(group).toHaveBeenCalledWith(
      expect.objectContaining({ limit: expected, groupBy }),
    );
  });

  it('keeps find_one limited to one record', async () => {
    await execute('find_one', {
      id: '91b09f28-2ce6-4ebd-a13e-ef3c34950535',
      select: ['id'],
    });

    expect(find).toHaveBeenCalledWith(expect.objectContaining({ limit: 1 }));
  });
});
