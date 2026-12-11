import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { RoomDto, RoomGameSnapshotDto } from '../../../api/roomApi'
import type { GameplayHandlers, RoomHub } from '../hooks/useGameHub'

const navigateMock = vi.hoisted(() => vi.fn())

const roomApiMock = vi.hoisted(() => ({
  getGameState: vi.fn(),
  getResults: vi.fn(),
  getMyAnswers: vi.fn(),
}))

vi.mock('../../../api/roomApi', () => ({
  roomApi: roomApiMock,
}))

vi.mock('react-redux', () => ({
  useSelector: (selector: (state: unknown) => unknown) =>
    selector({ auth: { user: { id: 1, username: 'Host' } } }),
}))

vi.mock('react-router-dom', () => ({
  useNavigate: () => navigateMock,
}))

import GameplayRoom from './GameplayRoom'

const room = {
  id: 20,
  title: 'Room',
  roomCode: 'ROOM01',
  hostId: 1,
  status: 'Playing',
  questionCount: 2,
  timePerQuestion: 30,
  maxPlayers: 4,
  isPublic: true,
  players: [],
  createdAt: new Date().toISOString(),
} as unknown as RoomDto

function question(index: number, id: number, text: string) {
  return {
    index,
    total: 2,
    id,
    questionText: text,
    imageUrl: null,
    questionType: 'MultipleChoice',
    difficulty: 1,
    options: [
      { id: id * 10 + 1, key: 'A', text: 'Alpha', displayOrder: 0 },
      { id: id * 10 + 2, key: 'B', text: 'Beta', displayOrder: 1 },
    ],
  }
}

function snapshot(index: number, id: number, text: string): RoomGameSnapshotDto {
  const deadline = new Date(Date.now() + 30_000).toISOString()
  return {
    room,
    match: { matchId: 'm1', status: 'Active' },
    phase: 'Open',
    question: question(index, id, text),
    timing: {
      startedAt: new Date().toISOString(),
      deadlineAt: deadline,
      serverTime: new Date().toISOString(),
      remainingMs: 30_000,
      graceMs: 500,
      revealDelayMs: 3000,
      timePerQuestion: 30,
    },
    me: {
      userId: 1,
      score: 0,
      rank: 1,
      connectionStatus: 'Online',
      answer: null,
      answerHistory: [],
      powerUps: {
        fiftyFifty: { used: false, eliminatedKeys: [] },
        doublePoints: { used: false, targetQuestionId: null, isFinalQuestion: false },
      },
    },
    leaderboard: [
      {
        userId: 1,
        username: 'Host',
        points: 0,
        rank: 1,
        joinedAt: new Date().toISOString(),
        connectionStatus: 'Online',
      },
    ],
    rival: null,
  }
}

function startedPayload(index: number, id: number, text: string) {
  return {
    roomId: 20,
    matchId: 'm1',
    questionIndex: index,
    totalQuestions: 2,
    question: question(index, id, text),
    startedAt: new Date().toISOString(),
    deadlineAt: new Date(Date.now() + 30_000).toISOString(),
    serverTime: new Date().toISOString(),
    timePerQuestion: 30,
  }
}

function createHub() {
  let handlers: GameplayHandlers = {}
  const hub = {
    messages: [],
    isConnected: true,
    chatRateLimited: false,
    sendMessage: vi.fn(),
    submitAnswer: vi.fn(),
    useFiftyFifty: vi.fn(),
    useDoublePoints: vi.fn(),
    getGameState: vi.fn(),
    reconnectRoom: vi.fn(),
    subscribeGameplay: vi.fn((next: GameplayHandlers) => {
      handlers = next
      return () => {
        handlers = {}
      }
    }),
  } as unknown as RoomHub

  return {
    hub,
    emit: () => handlers,
  }
}

async function renderRoom() {
  const { hub, emit } = createHub()
  const view = render(
    <GameplayRoom roomCode="ROOM01" initialRoom={room} hub={hub} />,
  )
  await waitFor(() => expect(hub.subscribeGameplay).toHaveBeenCalled())
  return { ...view, hub, emit }
}

beforeEach(() => {
  vi.clearAllMocks()
  roomApiMock.getGameState.mockReset()
  roomApiMock.getResults.mockReset()
  roomApiMock.getMyAnswers.mockReset()
})

describe('GameplayRoom server-authoritative events', () => {
  it('ignores duplicate QuestionStarted events for the same question', async () => {
    roomApiMock.getGameState.mockResolvedValue(snapshot(0, 1, 'Question one'))
    const { hub, emit } = await renderRoom()

    await screen.findByText('Question one')

    await act(async () => {
      emit().onQuestionStarted?.(startedPayload(0, 1, 'Duplicate text'))
    })

    expect(screen.queryByText('Duplicate text')).not.toBeInTheDocument()
    expect(screen.getByText('Question one')).toBeInTheDocument()

    await act(async () => {
      emit().onQuestionStarted?.(startedPayload(1, 2, 'Question two'))
    })

    expect(await screen.findByText('Question two')).toBeInTheDocument()
    expect(hub.submitAnswer).not.toHaveBeenCalled()
  })

  it('does not let a stale initial snapshot overwrite a newer question event', async () => {
    let resolveSnapshot: (value: RoomGameSnapshotDto) => void = () => undefined
    roomApiMock.getGameState.mockReturnValue(
      new Promise<RoomGameSnapshotDto>(resolve => {
        resolveSnapshot = resolve
      }),
    )

    const { emit } = await renderRoom()

    await act(async () => {
      emit().onQuestionStarted?.(startedPayload(1, 2, 'Newer question'))
    })

    await act(async () => {
      resolveSnapshot(snapshot(0, 1, 'Stale question'))
    })

    await waitFor(() => expect(screen.getByText('Newer question')).toBeInTheDocument())
    expect(screen.queryByText('Stale question')).not.toBeInTheDocument()
  })

  it('shows an aborted state instead of fake results on MatchStateUnavailable', async () => {
    roomApiMock.getGameState.mockRejectedValue({
      response: { status: 409, data: { code: 'MatchStateUnavailable' } },
    })

    await renderRoom()

    expect(await screen.findByText('MATCH ABORTED')).toBeInTheDocument()
    expect(roomApiMock.getResults).not.toHaveBeenCalled()
  })

  it('deduplicates rapid 50:50 activation before the server replies', async () => {
    roomApiMock.getGameState.mockResolvedValue(snapshot(0, 1, 'Question one'))
    const { hub } = await renderRoom()

    await screen.findByText('Question one')

    let resolvePowerUp: (value: unknown) => void = () => undefined
    ;(hub.useFiftyFifty as unknown as ReturnType<typeof vi.fn>).mockReturnValue(
      new Promise(resolve => {
        resolvePowerUp = resolve
      }),
    )

    const button = screen.getByText('50:50').closest('button')!
    fireEvent.click(button)
    fireEvent.click(button)
    fireEvent.click(button)

    expect(hub.useFiftyFifty).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolvePowerUp({
        applied: true,
        alreadyUsed: false,
        questionId: 1,
        eliminatedKeys: ['B'],
        targetQuestionId: null,
        isFinalQuestion: false,
      })
    })
  })

  it('hides rival intel when the player has no rival', async () => {
    roomApiMock.getGameState.mockResolvedValue(snapshot(0, 1, 'Question one'))

    await renderRoom()
    await screen.findByText('Question one')

    expect(screen.queryByText('LIVE RIVAL INTEL')).not.toBeInTheDocument()
  })

  it('updates rank from the reveal leaderboard', async () => {
    roomApiMock.getGameState.mockResolvedValue(snapshot(0, 1, 'Question one'))
    const { emit } = await renderRoom()

    await screen.findByText('Question one')

    await act(async () => {
      emit().onQuestionRevealed?.({
        roomId: 20,
        matchId: 'm1',
        questionIndex: 0,
        questionId: 1,
        correctOptionKeys: ['A'],
        explanationText: null,
        results: [
          {
            userId: 1,
            answered: true,
            chosenOptionKeys: ['A'],
            isCorrect: true,
            pointsAwarded: 900,
            totalScore: 900,
          },
        ],
        leaderboard: [
          {
            userId: 2,
            username: 'Rival',
            points: 1000,
            rank: 1,
            joinedAt: new Date().toISOString(),
            connectionStatus: 'Online',
          },
          {
            userId: 1,
            username: 'Host',
            points: 900,
            rank: 2,
            joinedAt: new Date().toISOString(),
            connectionStatus: 'Online',
          },
        ],
        revealAt: new Date().toISOString(),
        advanceAt: new Date(Date.now() + 3000).toISOString(),
      })
    })

    expect(await screen.findByText('#02')).toBeInTheDocument()
  })

  it('shows the live spectator waiting room after answering and awards points on reveal', async () => {
    roomApiMock.getGameState.mockResolvedValue(snapshot(0, 1, 'Question one'))
    const { hub, emit } = await renderRoom()

    await screen.findByText('Question one')
    ;(hub.submitAnswer as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      accepted: true,
      duplicate: false,
      receivedAt: new Date().toISOString(),
    })

    fireEvent.click(screen.getByText('Alpha'))
    expect(await screen.findByText('Waiting for others…')).toBeInTheDocument()

    await act(async () => {
      emit().onAnswerSubmitted?.({
        roomId: 20,
        matchId: 'm1',
        questionId: 1,
        userId: 2,
        accepted: true,
      })
    })

    await act(async () => {
      emit().onQuestionRevealed?.({
        roomId: 20,
        matchId: 'm1',
        questionIndex: 0,
        questionId: 1,
        correctOptionKeys: ['A'],
        explanationText: null,
        results: [
          {
            userId: 1,
            answered: true,
            chosenOptionKeys: ['A'],
            isCorrect: true,
            pointsAwarded: 900,
            totalScore: 900,
          },
        ],
        leaderboard: [],
        revealAt: new Date().toISOString(),
        advanceAt: new Date(Date.now() + 3000).toISOString(),
      })
    })

    expect(screen.queryByText('Waiting for others…')).not.toBeInTheDocument()
    expect(await screen.findByText('+900 PTS')).toBeInTheDocument()
  })

  it('plays the podium on live finish, then shows the final results screen', async () => {
    roomApiMock.getGameState.mockResolvedValue(snapshot(0, 1, 'Question one'))
    roomApiMock.getResults.mockResolvedValue([
      {
        userId: 1,
        username: 'Host',
        totalScore: 1000,
        finalRank: 1,
        accuracyRate: 1,
        finishedAt: new Date().toISOString(),
      },
    ])
    roomApiMock.getMyAnswers.mockResolvedValue([
      {
        questionId: 1,
        questionText: 'Question one',
        chosenOptionKey: 'A',
        chosenOptionText: 'Alpha',
        correctOptionKey: 'A',
        correctOptionText: 'Alpha',
        isCorrect: true,
        timeSpent: 3,
        allOptions: [],
      },
    ])

    const { emit } = await renderRoom()
    await screen.findByText('Question one')

    await act(async () => {
      emit().onGameFinished?.({
        roomId: 20,
        matchId: 'm1',
        results: [
          {
            userId: 1,
            username: 'Host',
            totalScore: 1000,
            finalRank: 1,
            accuracyRate: 1,
            finishedAt: new Date().toISOString(),
          },
        ],
        leaderboard: [],
      })
    })

    expect(await screen.findByText('🎉 Victory Podium 🎉')).toBeInTheDocument()

    fireEvent.click(screen.getByText('Skip'))

    expect(await screen.findByText('Match Results')).toBeInTheDocument()
    expect(screen.getByText('My stats summary').closest('section')).toHaveTextContent('100%')
    await waitFor(() => expect(roomApiMock.getMyAnswers).toHaveBeenCalledWith(20))
  })
})
