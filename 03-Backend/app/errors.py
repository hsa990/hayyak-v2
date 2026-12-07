"""One error family for the backend, so main.py needs one handler and the agent one `except`.

Every error carries its HTTP status in `code` and a readable `message`. Khalid's agent catches
`op.OperatorError` (re-exported from app.operator_mock.service), which covers all of these.
"""


class OperatorError(Exception):
    code = 400

    def __init__(self, message: str = "", code=None):
        super().__init__(message)
        self.message = message
        if code is not None:
            self.code = code


class LineNotFound(OperatorError, KeyError):
    code = 404

    def __init__(self, msisdn):
        super().__init__(f"Unknown line {msisdn}")
        self.msisdn = str(msisdn)

    def __str__(self):          # KeyError would add quotes
        return self.message


class GroupNotFound(OperatorError):
    code = 404

    def __init__(self, group_id):
        super().__init__(f"Unknown group {group_id}")


class NoConsent(OperatorError):
    code = 403

    def __init__(self, msisdn=""):
        super().__init__("This visitor has not given consent")


class InvalidLineState(OperatorError):
    """The line is in a state that doesn't allow this action (HTTP 409)."""
    code = 409


class InvalidAmount(OperatorError, ValueError):
    """Top-up amount outside 0-TOPUP_MAX_SAR (HTTP 422)."""
    code = 422


class OfferNotFound(OperatorError, KeyError):
    """Unknown offer id (HTTP 404)."""
    code = 404

    def __init__(self, offer_id):
        super().__init__(f"Unknown offer {offer_id}")

    def __str__(self):
        return self.message


class OfferClosed(InvalidLineState):
    """The offer was declined, replaced or expired, so it can't be confirmed (HTTP 409)."""
