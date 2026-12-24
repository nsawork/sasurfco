import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '../auth/authContext'
import { FeedCommentBox } from './FeedCommentBox'
import type { Session } from './sessionApi'

const me = { id: '1', email: 'a@b.c', username: 'ana', displayName: 'Ana', avatarUrl: null }
const session = {
  id: 's1',
  author: { username: 'bia', displayName: 'Bia', avatarUrl: null },
  commentCount: 2,
  recentComments: [{ author: { username: 'caio', displayName: 'Caio', avatarUrl: null }, text: 'boa' }],
} as unknown as Session

describe('FeedCommentBox', () => {
  it('comenta pelo feed: envia, soma no contador e o comentário novo entra no cartão', async () => {
    const authRequest = vi.fn().mockResolvedValue({ author: { username: 'ana', displayName: 'Ana', avatarUrl: null }, text: 'que onda!' })
    const onChange = vi.fn()
    const auth = { state: { status: 'authenticated', user: me }, authRequest } as unknown as AuthContextValue
    render(
      <MemoryRouter>
        <AuthContext.Provider value={auth}>
          <FeedCommentBox session={session} onChange={onChange} />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    const user = userEvent.setup()
    await user.type(screen.getByRole('textbox', { name: 'Comentar na sessão de Bia' }), 'que onda!')
    await user.click(screen.getByRole('button', { name: 'Enviar' }))

    expect(authRequest).toHaveBeenCalledWith('/api/sessions/s1/comments', { method: 'POST', body: { text: 'que onda!', parentId: null } })
    const updated = onChange.mock.calls[0][0] as Session
    expect(updated.commentCount).toBe(3)
    expect(updated.recentComments[0].text).toBe('que onda!')
  })
})
