// api/stages/settings.js: the presenter's reaction set and audience switch.
const {
    getSupabase
} = require('../../lib/supabase');
const {
    verifySession
} = require('../../lib/auth');
const {
    cleanSet
} = require('../../lib/reactions');

module.exports = async (req, res) => {
    if (req.method !== 'POST') return res.status(405).json({
        error: 'Method not allowed'
    });
    const user = await verifySession(req);
    if (!user) return res.status(401).json({
        error: 'Unauthorized'
    });

    const {
        stageId,
        reactions,
        allowAudienceReactions
    } = req.body || {};
    if (!stageId) return res.status(400).json({
        error: 'stageId is required.'
    });

    const sb = getSupabase();
    const {
        data: stage
    } = await sb.from('uwustage_stages').select('id, user_id, settings').eq('id', stageId).single();
    if (!stage || stage.user_id !== user.id) return res.status(403).json({
        error: 'Forbidden'
    });

    const settings = Object.assign({}, stage.settings || {});
    if (reactions !== undefined) {
        const set = cleanSet(reactions);
        if (!set) return res.status(400).json({
            error: 'Pick at least one reaction.'
        });
        settings.reactions = set;
    }
    if (allowAudienceReactions !== undefined) settings.allowAudienceReactions = !!allowAudienceReactions;

    const {
        error
    } = await sb.from('uwustage_stages')
        .update({
            settings,
            updated_at: new Date().toISOString()
        })
        .eq('id', stageId);
    if (error) return res.status(500).json({
        error: 'Failed to save settings.'
    });
    res.status(200).json({
        success: true,
        settings
    });
};
