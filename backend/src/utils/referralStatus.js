const VALID_TRANSITIONS = {
    PENDING: ["IN_REVIEW"],
    IN_REVIEW: ["ACCEPTED"],
    ACCEPTED: ["COMPLETE"],
    COMPLETE: []
};

function canTransition(currentStatus, newStatus) {
    const allowedStatuses = VALID_TRANSITIONS[currentStatus];

    if (!allowedStatuses) {
        return false;
    }

    return allowedStatuses.includes(newStatus);
}

function validateTransition(currentStatus, newStatus) {
    if (!canTransition(currentStatus, newStatus)) {
        const error = new Error(
            `Invalid referral status transition: ${currentStatus} -> ${newStatus}`
        );

        error.status = 400;
        throw error;
    }

    return true;
}

module.exports = {
    VALID_TRANSITIONS,
    canTransition,
    validateTransition
};