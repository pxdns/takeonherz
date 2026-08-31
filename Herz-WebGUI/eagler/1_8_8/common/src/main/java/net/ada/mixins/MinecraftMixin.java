package net.ada.mixins;

import net.ada.herz.webgui.WebGUIAPI;
import net.minecraft.client.Minecraft;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Minecraft.class)
public class MinecraftMixin {
    @Inject(method = "startGame", at = @At("HEAD"))
    private void startGame(CallbackInfo info) {
        WebGUIAPI webGUIAPI = new WebGUIAPI();
    }
}
