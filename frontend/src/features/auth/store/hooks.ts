import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '@/app/store';

/* react-redux 9 `withTypes` keeps dispatch thunk-aware and selectors bound to
   the application root state without per-call annotations. */
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
