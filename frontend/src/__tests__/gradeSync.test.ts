import { act, renderHook } from '@testing-library/react'
import { teacherService } from '@/services/teacher.service'
import type { Student } from '@/types'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GradeSyncRequest } from '@/types'
import { rowIssue, useGradeSync } from '@/features/integrations/gradeSync/useGradeSync'
import { integrationsService } from '@/services/integrations.service'

const row = (score: number | null) => ({ studentId: 's', fullName: 'S', score, comment: '' })

describe('grade rows', () => {
  it('flags empty and out-of-range scores', () => {
    expect(rowIssue(row(null), 100)).toBe('empty')
    expect(rowIssue(row(-1), 100)).toBe('invalid')
    expect(rowIssue(row(101), 100)).toBe('invalid')
    expect(rowIssue(row(Number.NaN), 100)).toBe('invalid')
    expect(rowIssue(row(0), 100)).toBeNull()
    expect(rowIssue(row(100), 100)).toBeNull()
  })
})

describe('Grade Sync demo integration', () => {
  const req = {
    params: { groupId: 'g-p221', subjectId: 'web', date: '2026-12-17', workType: 'lab', maxScore: 100, title: 'Lab 5' },
    rows: [row(90), row(75), row(null)],
    platforms: ['edupage', 'smartnation'],
  } as unknown as GradeSyncRequest

  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
  })
  afterEach(() => vi.useRealTimers())

  it('sends nothing over the network', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const p = integrationsService.startSync(req)
    await vi.runAllTimersAsync()
    const { jobId } = await p
    await vi.runAllTimersAsync()
    expect(fetchSpy).not.toHaveBeenCalled()
    const job = await integrationsService.getJob(jobId)
    expect(job.status).toBe('completed')
    expect(job.platforms.every((x) => x.result?.sent === 2)).toBe(true)
  })

  it('reports a partial result when one platform fails, and keeps history', async () => {
    const p = integrationsService.startSync(req, { failPlatform: 'smartnation' })
    await vi.runAllTimersAsync()
    const { jobId } = await p
    await vi.runAllTimersAsync()
    const job = await integrationsService.getJob(jobId)
    expect(job.status).toBe('partial')
    expect(job.platforms.find((x) => x.platform === 'smartnation')?.state).toBe('error')

    const h = integrationsService.getHistory()
    await vi.runAllTimersAsync()
    const history = await h
    expect(history[0]).toMatchObject({ id: jobId, demo: true, studentsCount: 2 })
  })
})

describe('grade draft roster', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('ignores a late response after switching groups', async () => {
    let finish!: (students: Student[]) => void
    const first = new Promise<Student[]>((resolve) => { finish = resolve })
    const student = { id: 'b1', groupId: 'b', fullName: 'Student B', email: 'b@example.com' }
    vi.spyOn(teacherService, 'getMyGroups').mockResolvedValue([])
    vi.spyOn(teacherService, 'getMySubjects').mockResolvedValue([])
    vi.spyOn(integrationsService, 'getHistory').mockResolvedValue([])
    vi.spyOn(teacherService, 'getGroupStudents')
      .mockReturnValueOnce(first)
      .mockResolvedValueOnce([student])

    const { result, unmount } = renderHook(useGradeSync)
    await act(async () => result.current.setParams({ ...result.current.params, groupId: 'a' }))
    await act(async () => result.current.setParams({ ...result.current.params, groupId: 'b' }))
    act(() => result.current.updateRow(0, { score: 85 }))
    await act(async () => finish([]))
    expect(result.current.rows).toMatchObject([{ studentId: 'b1', score: 85 }])
    expect(result.current.loadingStudents).toBe(false)
    unmount()
  })
})
