import {
  HttpErrorResponse,
  HttpHandler,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import {
  of,
  throwError,
} from 'rxjs';

import {
  isTemporaryServerFailure,
  RestFailureInterceptor,
  SSR_REST_REQUEST_FAILED,
} from './rest-failure.interceptor';

describe('RestFailureInterceptor', () => {
  let res: any;
  let interceptor: RestFailureInterceptor;
  const request = new HttpRequest('GET', 'https://rest.api/core/items/1');

  function handlerFailingWith(status: number): HttpHandler {
    return { handle: () => throwError(() => new HttpErrorResponse({ status })) };
  }

  beforeEach(() => {
    res = { locals: {} };
    interceptor = new RestFailureInterceptor(res);
  });

  it('should not mark the response when the request succeeds', () => {
    const handler: HttpHandler = { handle: () => of(new HttpResponse({ status: 200 })) };
    interceptor.intercept(request, handler).subscribe();
    expect(res.locals[SSR_REST_REQUEST_FAILED]).toBeUndefined();
  });

  [0, 429, 500, 503].forEach((status: number) => {
    it(`should mark the response when the request fails with status ${status}`, () => {
      interceptor.intercept(request, handlerFailingWith(status)).subscribe({ error: () => undefined });
      expect(res.locals[SSR_REST_REQUEST_FAILED]).toBeTrue();
    });
  });

  [401, 403, 404, 422].forEach((status: number) => {
    it(`should not mark the response when the request fails with status ${status}`, () => {
      interceptor.intercept(request, handlerFailingWith(status)).subscribe({ error: () => undefined });
      expect(res.locals[SSR_REST_REQUEST_FAILED]).toBeUndefined();
    });
  });

  it('should still pass the error on', (done: DoneFn) => {
    interceptor.intercept(request, handlerFailingWith(500)).subscribe({
      error: (error: unknown) => {
        expect((error as HttpErrorResponse).status).toBe(500);
        done();
      },
    });
  });

  it('should not fail when there is no express response', () => {
    interceptor = new RestFailureInterceptor(null);
    expect(() => interceptor.intercept(request, handlerFailingWith(500)).subscribe({ error: () => undefined })).not.toThrow();
  });

  describe('isTemporaryServerFailure', () => {
    it('should be true for no response, 429 and 5xx only', () => {
      expect(isTemporaryServerFailure(0)).toBeTrue();
      expect(isTemporaryServerFailure(429)).toBeTrue();
      expect(isTemporaryServerFailure(502)).toBeTrue();
      expect(isTemporaryServerFailure(200)).toBeFalse();
      expect(isTemporaryServerFailure(404)).toBeFalse();
    });
  });
});
