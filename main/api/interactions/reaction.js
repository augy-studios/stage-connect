// api/interactions/reaction.js
const {
    getSupabase
} = require('../../lib/supabase');
const {
    handleCors
} = require('../../lib/cors');
const {
    MAX_AUDIENCE_EXTRAS,
    isReactionName,
    stageSet,
    allowsAudience
} = require('../../lib/reactions');

module.exports = async (req, res) => {
    if (handleCors(req, res)) return;
    const sb = getSupabase();
    if (req.method === 'GET') {
        const {
            stageId
        } = req.query;
        if (!stageId) return res.status(400).json({
            error: 'stageId is required.'
        });
        const [{
            data: stage
        }, {
            data
        }] = await Promise.all([
            sb.from('uwustage_stages').select('settings').eq('id', stageId).single(),
            sb.from('uwustage_reactions').select('reaction_type').eq('stage_id', stageId)
        ]);
        const set = stageSet(stage?.settings);
        const counts = {};
        set.forEach(r => {
            counts[r] = 0;
        });
        (data || []).forEach(r => {
            if (isReactionName(r.reaction_type)) counts[r.reaction_type] = (counts[r.reaction_type] || 0) + 1;
        });
        // The set first, in the presenter's order, then what the audience
        // added, most used first.
        const extras = Object.keys(counts).filter(r => !set.includes(r)).sort((a, b) => counts[b] - counts[a]);
        const reactions = [...set, ...extras].map(reaction_type => ({
            reaction_type,
            count: counts[reaction_type],
            audience: !set.includes(reaction_type)
        }));
        return res.status(200).json({
            reactions,
            set,
            allowAudience: allowsAudience(stage?.settings)
        });
    }
    if (req.method === 'POST') {
        const {
            stageId,
            reactionType,
            reactorToken
        } = req.body || {};
        if (!stageId || !isReactionName(reactionType)) return res.status(400).json({
            error: 'Invalid reaction type.'
        });
        const {
            data: stage
        } = await sb.from('uwustage_stages').select('settings').eq('id', stageId).single();
        if (!stage) return res.status(404).json({
            error: 'Stage not found.'
        });
        const set = stageSet(stage.settings);
        if (!set.includes(reactionType)) {
            if (!allowsAudience(stage.settings)) return res.status(403).json({
                error: 'This stage only accepts its own reactions.',
                code: 'set-only'
            });
            const {
                data: used
            } = await sb.from('uwustage_reactions').select('reaction_type').eq('stage_id', stageId);
            const extras = new Set((used || []).map(r => r.reaction_type).filter(r => !set.includes(r)));
            if (!extras.has(reactionType) && extras.size >= MAX_AUDIENCE_EXTRAS) return res.status(409).json({
                error: 'This stage has reached its limit of audience reactions.',
                code: 'audience-limit'
            });
        }
        await sb.from('uwustage_reactions').insert({
            stage_id: stageId,
            reaction_type: reactionType,
            reactor_token: reactorToken
        });
        return res.status(201).json({
            success: true
        });
    }
    res.status(405).json({
        error: 'Method not allowed'
    });
};
