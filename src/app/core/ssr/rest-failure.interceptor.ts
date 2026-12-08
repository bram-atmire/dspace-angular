import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
} from '@angular/common/http';
import {
  Inject,
  Injectable,
  Optional,
} from '@angular/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

import { RESPONSE } from '../../../express.tokens';

/**
 * Name of the property on the express response's `locals` that tells the server that at least one
 * request made while rendering the page failed on the server's side.
 */
export const SSR_REST_REQUEST_FAILED = 'ssrRestRequestFailed';

/**
 * Whether the given status code means that the server could not (or refused to) answer right now,
 * as opposed to an answer about the requested object (e.g. 401, 403, 404, 422).
 * @param status the http status code, 0 when there was no response at all
 */
export function isTemporaryServerFailure(status: number): boolean {
  return status === 0 || status === 429 || status >= 500;
}

/**
 * Http Interceptor used during server-side rendering only. When a request fails because the server
 * could not answer (no response, 429 or 5xx), it marks the express response, so the rendered page,
 * which is incomplete, is not saved in the server-side rendering caches.
 */
@Injectable({ providedIn: 'root' })
export class RestFailureInterceptor implements HttpInterceptor {
  constructor(@Optional() @Inject(RESPONSE) protected res: any) {
  }

  /**
   * Pass the request on and mark the express response when it fails temporarily
   * @param httpRequest
   * @param next
   */
  intercept(httpRequest: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    return next.handle(httpRequest).pipe(
      tap({
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && isTemporaryServerFailure(error.status) && this.res?.locals) {
            this.res.locals[SSR_REST_REQUEST_FAILED] = true;
          }
        },
      }),
    );
  }
}
