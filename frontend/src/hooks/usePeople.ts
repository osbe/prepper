import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { addPerson, getPeople, invitePerson, removePerson, setAccess, type Access } from '../api/people'

const KEY = ['people']

export const usePeople = () => useQuery({ queryKey: KEY, queryFn: getPeople })

/** Changes to people always need the server, so none of them are queued. */
function usePeopleMutation<Input, Result>(mutationFn: (input: Input) => Promise<Result>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn, onSuccess: () => qc.invalidateQueries({ queryKey: KEY }) })
}

export const useAddPerson = () =>
  usePeopleMutation(({ name, access }: { name: string; access: Access }) => addPerson(name, access))

export const useSetAccess = () =>
  usePeopleMutation(({ id, access }: { id: number; access: Access }) => setAccess(id, access))

export const useInvitePerson = () => usePeopleMutation(invitePerson)

export const useRemovePerson = () => usePeopleMutation(removePerson)
