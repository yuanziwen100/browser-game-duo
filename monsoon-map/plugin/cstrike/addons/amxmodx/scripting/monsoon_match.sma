/*
 * Monsoon | Meilan Estuary — map information and first-to-five scorekeeper
 * Copyright (C) 2026 Tide Arcade contributors
 *
 * SPDX-License-Identifier: GPL-3.0-or-later
 * The Half-Life engine linking exception described in AMXX-LICENSE.txt
 * is also granted for this plugin. Distributed without any warranty.
 *
 * No GameDLL hooks, extra modules, client settings or server commands.
 * All strings shown inside the game are ASCII for older clients.
 */
#include <amxmodx>
#pragma semicolon 1

#define MAP_NAME "cs_monsoon"
#define GOAL 5
#define INTRO_TASK 6410
#define TEAM_T 1
#define TEAM_CT 2
#define VOTE_SECONDS 30.0

enum { NONE, MATCH, PRACTICE, FINISHED };
enum { CLOSED, FREEZE, LIVE };

new bool:g_enabled, bool:g_canScore;
new g_mode = MATCH, g_round = CLOSED, g_next = NONE;
new g_ct, g_t, g_draws, g_hud;
new g_voteMode, g_voteTeam, g_voter;
new Float:g_deadline;

public plugin_init()
{
    register_plugin("Monsoon | Meilan Estuary", "1.0.0", "Tide Arcade");

    new map[32];
    get_mapname(map, charsmax(map));
    if (!equali(map, MAP_NAME)) return;

    g_enabled = true;
    g_hud = CreateHudSyncObj();
    register_clcmd("say /mapinfo", "cmd_info");
    register_clcmd("say_team /mapinfo", "cmd_info");
    register_clcmd("say /mr", "cmd_score");
    register_clcmd("say_team /mr", "cmd_score");
    register_clcmd("say /score", "cmd_score");
    register_clcmd("say_team /score", "cmd_score");
    register_clcmd("say /practice", "cmd_practice");
    register_clcmd("say_team /practice", "cmd_practice");
    register_clcmd("say /match", "cmd_match");
    register_clcmd("say_team /match", "cmd_match");

    // ReGameDLL_CS: RestartRound, OnRoundFreezeEnd, EndRoundMessage.
    register_event("HLTV", "on_prepare", "a", "1=0", "2=0");
    register_logevent("on_start", 2, "1=Round_Start");
    register_event("TextMsg", "on_notice", "a");
    register_logevent("on_closed", 2, "1=Round_End");
}

public client_putinserver(id)
{
    if (!g_enabled || is_user_bot(id) || is_user_hltv(id)) return;
    remove_task(INTRO_TASK + id);
    set_task(5.0, "welcome", INTRO_TASK + id);
}

public client_disconnected(id)
{
    if (!g_enabled) return;
    remove_task(INTRO_TASK + id);
    if (id == g_voter) clear_vote();
}

public welcome(task)
{
    new id = task - INTRO_TASK;
    if (g_enabled && is_user_connected(id)) show_info(id);
}

location(id, text[], len)
{
    if (!is_user_alive(id)) {
        copy(text, len, "Meilan Estuary");
        return;
    }
    new pos[3];
    get_user_origin(id, pos);
    new x = pos[0], y = pos[1];
    if (-1390 <= x <= -940 && 155 <= y <= 595) copy(text, len, "West Cabin");
    else if (680 <= x <= 1290 && 1210 <= y <= 1770) copy(text, len, "North Warehouse");
    else if (-752 <= x <= 48 && -1840 <= y <= -1180) copy(text, len, "South Pier");
    else if (-620 <= x <= 240 && 1760 <= y <= 2100) copy(text, len, "North Bank");
    else if (x < -540) copy(text, len, "West Street");
    else if (x > -110) copy(text, len, "East Sawmill");
    else copy(text, len, "Central Market");
}

show_info(id)
{
    new place[32];
    location(id, place, charsmax(place));
    set_hudmessage(122, 226, 202, 0.04, 0.23, 0, 0.0, 6.0, 0.15, 0.45, -1);
    ShowSyncHudMsg(id, g_hud, "MONSOON  /  %s^nWest Cabin + North Warehouse^nRescue zone: South Pier", place);
    client_print(id, print_chat, "[Monsoon] Meilan Estuary | Rescue: West Cabin & North Warehouse. Return to South Pier.");
    client_print(id, print_chat, "[Monsoon] /mapinfo  /score  /practice  /match | First to %d. Draws give no points.", GOAL);
    print_score(id);
}

public cmd_info(id)
{
    show_info(id);
    return PLUGIN_HANDLED;
}

public cmd_score(id)
{
    print_score(id);
    return PLUGIN_HANDLED;
}

print_score(id)
{
    new status[36];
    if (g_mode == FINISHED) {
        if (g_ct >= GOAL) copy(status, charsmax(status), "CT won | /match to play again");
        else copy(status, charsmax(status), "T won | /match to play again");
    }
    else if (g_mode == PRACTICE) copy(status, charsmax(status), "Practice | not scored");
    else if (!both_teams()) copy(status, charsmax(status), "Waiting for both teams");
    else if (!g_canScore || g_round == CLOSED) copy(status, charsmax(status), "Next full round");
    else copy(status, charsmax(status), "First to 5");

    client_print(id, print_chat, "[Monsoon] CT %d : %d T | Draws %d | %s", g_ct, g_t, g_draws, status);
    if (g_next == PRACTICE) client_print(id, print_chat, "[Monsoon] Next round: practice.");
    else if (g_next == MATCH) client_print(id, print_chat, "[Monsoon] Next round: new match.");
}

// Include eliminated participants, but never spectators, relays or bots.
bool:both_teams()
{
    new players[32], count, team;
    new bool:ct, bool:t;
    get_players(players, count, "ch");
    for (new i = 0; i < count; i++) {
        team = get_user_team(players[i]);
        if (team == TEAM_T) t = true;
        if (team == TEAM_CT) ct = true;
        if (ct && t) return true;
    }
    return false;
}

clear_vote()
{
    g_voteMode = NONE;
    g_voteTeam = 0;
    g_voter = 0;
}

request_mode(id, requested)
{
    new team = get_user_team(id);
    if ((team != TEAM_T && team != TEAM_CT) || is_user_bot(id) || is_user_hltv(id)) {
        client_print(id, print_chat, "[Monsoon] Join a playing team first.");
        return;
    }
    if (g_next != NONE) {
        print_score(id);
        return;
    }
    if (requested == PRACTICE && g_mode == PRACTICE) {
        client_print(id, print_chat, "[Monsoon] Practice is already active.");
        return;
    }
    if (!both_teams()) {
        client_print(id, print_chat, "[Monsoon] Unscored while waiting. One player on each team is required to change modes.");
        return;
    }

    if (g_voteMode != NONE && (get_gametime() >= g_deadline ||
        !is_user_connected(g_voter) || get_user_team(g_voter) != g_voteTeam)) clear_vote();

    if (g_voteMode == NONE) {
        g_voteMode = requested;
        g_voteTeam = team;
        g_voter = id;
        g_deadline = get_gametime() + VOTE_SECONDS;
        new who[3];
        if (team == TEAM_CT) copy(who, charsmax(who), "CT");
        else copy(who, charsmax(who), "T");
        if (requested == MATCH)
            client_print(0, print_chat, "[Monsoon] %s requests a new score. Other team: type /match within 30s to accept.", who);
        else
            client_print(0, print_chat, "[Monsoon] %s requests practice. Other team: type /practice within 30s to accept.", who);
        return;
    }

    if (team == g_voteTeam || requested != g_voteMode) {
        client_print(id, print_chat, "[Monsoon] Waiting for the other team to confirm the same mode.");
        return;
    }

    g_next = requested;
    clear_vote();
    if (requested == MATCH) client_print(0, print_chat, "[Monsoon] New match from the next round. Scores will start at 0:0.");
    else client_print(0, print_chat, "[Monsoon] Practice from the next round. Match scoring will stop.");
}

public cmd_match(id)
{
    request_mode(id, MATCH);
    return PLUGIN_HANDLED;
}

public cmd_practice(id)
{
    request_mode(id, PRACTICE);
    return PLUGIN_HANDLED;
}

public on_prepare()
{
    if (g_next != NONE) {
        g_mode = g_next;
        g_next = NONE;
        g_ct = g_t = g_draws = 0;
        clear_vote();
    }
    g_round = FREEZE;
    g_canScore = (g_mode == MATCH && both_teams());
}

public on_start()
{
    if (g_round == LIVE) return;
    if (g_round == CLOSED) on_prepare();
    g_round = LIVE;
    g_canScore = (g_mode == MATCH && both_teams());
    if (g_canScore) {
        set_hudmessage(122, 226, 202, 0.04, 0.23, 0, 0.0, 3.5, 0.15, 0.35, -1);
        ShowSyncHudMsg(0, g_hud, "MONSOON  /  First to %d^nCT  %d : %d  T   |   Draws %d", GOAL, g_ct, g_t, g_draws);
    }
}

public on_closed()
{
    g_round = CLOSED;
    g_canScore = false;
}

// The normal scoreboard and the plugin's match counter are independent.
// Never tally TeamScore snapshots (also sent on joins and team changes).
public on_notice()
{
    new message[48];
    read_data(2, message, charsmax(message));
    if (equal(message, "#Game_Commencing") || equal(message, "#Game_will_restart_in")) {
        on_closed();
        clear_vote();
        return;
    }
    if (g_round == CLOSED) return;

    new win;
    if (equal(message, "#CTs_Win") || equal(message, "#All_Hostages_Rescued")) win = TEAM_CT;
    else if (equal(message, "#Terrorists_Win") || equal(message, "#Hostages_Not_Rescued")) win = TEAM_T;
    else if (!equal(message, "#Round_Draw")) return;

    // Close the round before announcing anything. A repeated message, or
    // a subsequent Round_End event, cannot award another point.
    new bool:counted = g_canScore && g_mode == MATCH && both_teams();
    on_closed();
    if (!counted) return;

    if (win == TEAM_CT) g_ct++;
    else if (win == TEAM_T) g_t++;
    else g_draws++;

    if (g_ct >= GOAL || g_t >= GOAL) {
        g_mode = FINISHED;
        new winner[3];
        if (g_ct >= GOAL) copy(winner, charsmax(winner), "CT");
        else copy(winner, charsmax(winner), "T");
        set_hudmessage(249, 199, 104, -1.0, 0.23, 0, 0.0, 6.0, 0.15, 0.5, -1);
        ShowSyncHudMsg(0, g_hud, "MONSOON  /  %s wins^nCT  %d : %d  T", winner, g_ct, g_t);
        print_score(0);
    } else if (!win) {
        client_print(0, print_chat, "[Monsoon] Draw. CT %d : %d T | Draws %d", g_ct, g_t, g_draws);
    } else {
        client_print(0, print_chat, "[Monsoon] CT %d : %d T | First to %d | Draws %d", g_ct, g_t, GOAL, g_draws);
    }
}
