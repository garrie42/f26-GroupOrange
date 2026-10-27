const logAuditEvent = async (
    tx,
    actor,
    actionType,
    resourceId,
    ipAddress
) => {
    return tx.auditLog.create({
        data: {
            userId: actor.userId,
            actionType,
            resourceId,
            ipAddress
        }
    });
};

module.exports = {
    logAuditEvent
};