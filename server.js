require('dotenv').config();
const express = require('express');
const { InteractionType, InteractionResponseType, verifyKeyMiddleware } = require('discord-interactions');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

// ─────────────────────────────────────────────────────────
// 1) INTERACTIONS ENDPOINT
//    Discord Developer Portal → Interactions Endpoint URL:
//    https://your-domain.com/interactions
// ─────────────────────────────────────────────────────────
app.post('/interactions',
  verifyKeyMiddleware(process.env.DISCORD_PUBLIC_KEY),
  (req, res) => {
    const interaction = req.body;

    // PING - Discord's endpoint verification check
    if (interaction.type === InteractionType.PING) {
      console.log('✅ Discord PING verification succeeded');
      return res.json({ type: InteractionResponseType.PONG });
    }

    // APPLICATION_COMMAND - slash commands
    if (interaction.type === InteractionType.APPLICATION_COMMAND) {
      const { name } = interaction.data;

      switch (name) {
        case 'dogrula':
          return res.json({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content: '✅ Doğrulama başarılı! Hoş geldin.',
              flags: 64, // Ephemeral (visible only to the invoking user)
            },
          });

        case 'bilgi':
          return res.json({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content: '🤖 CodderDragon Bot v1.0 | Sunucu doğrulama ve yönetim botu.',
              flags: 64,
            },
          });

        default:
          return res.json({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content: `❓ Bilinmeyen komut: ${name}`,
              flags: 64,
            },
          });
      }
    }

    // MESSAGE_COMPONENT - button / select menu interactions
    if (interaction.type === InteractionType.MESSAGE_COMPONENT) {
      const customId = interaction.data.custom_id;

      if (customId === 'verify_button') {
        return res.json({
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: {
            content: '✅ Doğrulama tamamlandı! Rolün verildi.',
            flags: 64,
          },
        });
      }
    }

    // Modal Submit
    if (interaction.type === InteractionType.MODAL_SUBMIT) {
      return res.json({
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          content: '📋 Form yanıtın alındı!',
          flags: 64,
        },
      });
    }

    return res.status(400).json({ error: 'Unknown interaction type' });
  }
);

// ─────────────────────────────────────────────────────────
// 2) LINKED ROLES VERIFICATION
//    Discord Developer Portal → Linked Roles Verification URL:
//    https://your-domain.com/linked-role
// ─────────────────────────────────────────────────────────

// Minimal cookie reader so we don't need an extra dependency.
function readCookie(req, name) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

const redirectUri = () =>
  process.env.DISCORD_REDIRECT_URI || `${process.env.BASE_URL}/linked-role/callback`;

// Start the OAuth2 flow
app.get('/linked-role', (req, res) => {
  const state = crypto.randomUUID();

  const params = new URLSearchParams({
    client_id: process.env.DISCORD_APP_ID,
    redirect_uri: redirectUri(),
    response_type: 'code',
    scope: 'identify role_connections.write',
    state: state,
  });

  // Store the state in a short-lived cookie; it is checked in the callback (CSRF protection)
  res.cookie('clientState', state, {
    maxAge: 1000 * 60 * 5,
    httpOnly: true,
    sameSite: 'lax',
    secure: (process.env.BASE_URL || '').startsWith('https://'),
  });
  res.redirect(`https://discord.com/api/oauth2/authorize?${params}`);
});

// OAuth2 callback
app.get('/linked-role/callback', async (req, res) => {
  try {
    const { code, state } = req.query;

    // Reject the request unless the state matches the one we issued
    const expectedState = readCookie(req, 'clientState');
    res.clearCookie('clientState');
    if (!state || !expectedState || state !== expectedState) {
      return res.status(403).send('Geçersiz veya süresi dolmuş doğrulama isteği. Lütfen tekrar deneyin.');
    }

    if (!code) {
      return res.status(400).send('Yetkilendirme kodu bulunamadı.');
    }

    // Exchange the authorization code for an access token
    const tokenResponse = await fetch('https://discord.com/api/v10/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_APP_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code: code,
        redirect_uri: redirectUri(),
      }),
    });

    const tokens = await tokenResponse.json();

    if (!tokens.access_token) {
      return res.status(400).send('Token alınamadı.');
    }

    // Fetch the user's profile
    const userResponse = await fetch('https://discord.com/api/v10/users/@me', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });

    const user = await userResponse.json();

    // Update the user's linked role metadata
    const metadata = {
      platform_name: 'CodderDragon Doğrulama',
      platform_username: user.username,
      metadata: {
        verified: 1, // boolean: user passed verification
        joined_at: new Date().toISOString(), // datetime: when the user verified
      },
    };

    await fetch(`https://discord.com/api/v10/users/@me/applications/${process.env.DISCORD_APP_ID}/role-connection`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${tokens.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(metadata),
    });

    res.send(`
      <!DOCTYPE html>
      <html lang="tr">
      <head>
        <meta charset="UTF-8">
        <title>Doğrulama Başarılı</title>
        <style>
          body { font-family: 'Segoe UI', sans-serif; background: #1a1a2e; color: #e0e0e0; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; }
          .card { background: #16213e; padding: 40px; border-radius: 16px; text-align: center; box-shadow: 0 8px 32px rgba(0,0,0,0.3); }
          .card h1 { color: #5865F2; }
          .card p { color: #b0b0b0; }
        </style>
      </head>
      <body>
        <div class="card">
          <h1>✅ Doğrulama Başarılı!</h1>
          <p>Merhaba <strong>${user.username}</strong>, bağlı rolün güncellendi.</p>
          <p>Bu sayfayı kapatabilirsin.</p>
        </div>
      </body>
      </html>
    `);
  } catch (error) {
    console.error('Linked role error:', error);
    res.status(500).send('Bir hata oluştu.');
  }
});

// ─────────────────────────────────────────────────────────
// 3) TERMS OF SERVICE
//    Discord Developer Portal → Terms of Service URL: https://your-domain.com/terms
// ─────────────────────────────────────────────────────────
app.get('/terms', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'terms.html'));
});

// ─────────────────────────────────────────────────────────
// 4) PRIVACY POLICY
//    Discord Developer Portal → Privacy Policy URL: https://your-domain.com/privacy
// ─────────────────────────────────────────────────────────
app.get('/privacy', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'privacy.html'));
});

// Static files
app.use(express.static(path.join(__dirname, 'public')));

// Home page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start the server
app.listen(PORT, () => {
  console.log(`CodderDragon verification server listening on port ${PORT}`);
  console.log('Endpoints: /interactions  /linked-role  /terms  /privacy');
});
